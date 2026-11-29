-- T-04: confirm, cancel and expire reservations. A new migration: the earlier ones are applied and are not edited.
--
-- Why these functions: the stock moves only inside the database (R1), and each state change locks its
-- reservation row, so two calls on the same reservation run one after the other and only one of them
-- changes anything. A reservation is the order once confirmed: there is no orders table.
--
-- Domain codes (reach the client as error.code; the message is the only text a client sees):
--   RS008 reservation not found in the caller's shop (same answer for a reservation that does not exist)
--   RS009 the reservation is pending but its time is up, so it cannot be confirmed
--   RS010 the reservation is no longer pending (confirmed, cancelled or expired)
-- RS001 to RS006 keep their meaning; RS007 stays retired.
-- A caller without a shop gets 42501, as in reserve_stock. Without a session PostgREST answers 42501 itself.
--
-- Time: a reservation is expired when its expires_at is not after now(). Nothing runs on a schedule:
-- release_expired_reservations frees the stock when the app asks for it (T-05).

-- Confirms a pending reservation: it becomes an order and the physical and reserved stock both go down.
-- Repeating the call on a confirmed reservation returns it without touching the stock again.
create function public.confirm_reservation(p_reservation_id uuid)
returns public.reservations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid := public.current_shop_id();
  v_reservation public.reservations;
begin
  if v_shop_id is null then
    raise exception 'Tu usuario no pertenece a ninguna tienda' using errcode = '42501';
  end if;

  -- The row lock serialises the calls on this reservation; the second one reads the status the first one wrote.
  select r.* into v_reservation
  from public.reservations as r
  where r.id = p_reservation_id and r.shop_id = v_shop_id
  for update;

  if not found then
    raise exception 'Reserva no encontrada' using errcode = 'RS008';
  end if;

  if v_reservation.status = 'confirmed' then
    return v_reservation;
  end if;

  if v_reservation.status <> 'pending' then
    raise exception 'La reserva ya no está pendiente' using errcode = 'RS010';
  end if;

  if v_reservation.expires_at <= now() then
    raise exception 'La reserva ha caducado' using errcode = 'RS009';
  end if;

  update public.reservations as r
  set status = 'confirmed', updated_at = now()
  where r.id = v_reservation.id
  returning * into v_reservation;

  -- The order takes the units out of the warehouse (on hand) and out of the reserved count.
  -- The available stock (on hand minus reserved) does not change.
  update public.products as p
  set stock_on_hand = p.stock_on_hand - v_reservation.quantity,
      stock_reserved = p.stock_reserved - v_reservation.quantity,
      updated_at = now()
  where p.id = v_reservation.product_id and p.shop_id = v_shop_id;

  return v_reservation;
end;
$$;

-- Cancels a pending reservation, expired or not: the reserved units go back to the available stock.
-- Repeating the call on a cancelled reservation returns it without releasing the stock again.
create function public.cancel_reservation(p_reservation_id uuid)
returns public.reservations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid := public.current_shop_id();
  v_reservation public.reservations;
begin
  if v_shop_id is null then
    raise exception 'Tu usuario no pertenece a ninguna tienda' using errcode = '42501';
  end if;

  select r.* into v_reservation
  from public.reservations as r
  where r.id = p_reservation_id and r.shop_id = v_shop_id
  for update;

  if not found then
    raise exception 'Reserva no encontrada' using errcode = 'RS008';
  end if;

  if v_reservation.status = 'cancelled' then
    return v_reservation;
  end if;

  if v_reservation.status <> 'pending' then
    raise exception 'La reserva ya no está pendiente' using errcode = 'RS010';
  end if;

  update public.reservations as r
  set status = 'cancelled', updated_at = now()
  where r.id = v_reservation.id
  returning * into v_reservation;

  update public.products as p
  set stock_reserved = p.stock_reserved - v_reservation.quantity,
      updated_at = now()
  where p.id = v_reservation.product_id and p.shop_id = v_shop_id;

  return v_reservation;
end;
$$;

-- Expires the caller's shop's pending reservations whose time is up and gives their stock back.
-- Returns how many reservations it expired. Reservations of other shops are never touched.
create function public.release_expired_reservations()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid := public.current_shop_id();
  v_released integer;
begin
  if v_shop_id is null then
    raise exception 'Tu usuario no pertenece a ninguna tienda' using errcode = '42501';
  end if;

  -- One statement: the expired rows, the stock they release per product, and the product update.
  -- Data-modifying WITH statements always run to completion, so the count below is the full number.
  with expired as (
    update public.reservations as r
    set status = 'expired', updated_at = now()
    where r.shop_id = v_shop_id
      and r.status = 'pending'
      and r.expires_at <= now()
    returning r.product_id, r.quantity
  ),
  per_product as (
    select e.product_id, sum(e.quantity)::integer as total
    from expired as e
    group by e.product_id
  ),
  released as (
    update public.products as p
    set stock_reserved = p.stock_reserved - pp.total,
        updated_at = now()
    from per_product as pp
    where p.id = pp.product_id and p.shop_id = v_shop_id
  )
  select count(*)::integer into v_released from expired;

  return v_released;
end;
$$;

revoke execute on function public.confirm_reservation(uuid) from public, anon;
grant execute on function public.confirm_reservation(uuid) to authenticated;

revoke execute on function public.cancel_reservation(uuid) from public, anon;
grant execute on function public.cancel_reservation(uuid) to authenticated;

revoke execute on function public.release_expired_reservations() from public, anon;
grant execute on function public.release_expired_reservations() to authenticated;
