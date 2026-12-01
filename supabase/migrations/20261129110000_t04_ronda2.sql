-- T-04 round 2 (Testing H4, H5). A new migration: 20261129100000 is applied and keeps its round-1 text.
--
-- Why: release_expired_reservations used to lock its due reservations in whatever order the scan returned
-- them. Two overlapping calls could then wait for each other and fail with 40P01 (deadlock). Locking the due
-- reservations one by one in id order makes overlapping calls queue behind each other instead.
-- Confirm and cancel also lock a reservation before its product, so the reservation rows always come first.
-- The products are then updated in one statement, without their own lock order: a call only reaches that step
-- after it has locked every due reservation, and an overlapping call cannot hold product locks before that.
--
-- Only release_expired_reservations changes. Its signature, its grants and its domain behaviour stay as they were.

create or replace function public.release_expired_reservations()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid := public.current_shop_id();
  v_due_ids uuid[] := '{}';
  v_due_id uuid;
  v_released integer;
begin
  if v_shop_id is null then
    raise exception 'Tu usuario no pertenece a ninguna tienda' using errcode = '42501';
  end if;

  -- Phase 1: lock the due reservations one by one in id order and collect them.
  for v_due_id in
    select r.id
    from public.reservations as r
    where r.shop_id = v_shop_id
      and r.status = 'pending'
      and r.expires_at <= now()
    order by r.id
    for update
  loop
    v_due_ids := array_append(v_due_ids, v_due_id);
  end loop;

  -- Phase 2: expire them and release their stock in one statement.
  -- Data-modifying WITH statements always run to completion, so the count below is the full number.
  with expired as (
    update public.reservations as r
    set status = 'expired', updated_at = now()
    where r.id = any (v_due_ids)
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
