-- T-03 round 2 (Testing findings H1 to H6). A new migration: 20261128140000 is applied and is not edited.

-- H2: TRUNCATE, REFERENCES and TRIGGER bypass RLS. Client roles get none of them, on any table of public.
revoke truncate, references, trigger on public.shops, public.shop_members, public.products, public.reservations
  from anon, authenticated;

-- Future tables created by the migration role do not hand these privileges to clients either.
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;

-- Reservations are written only by reserve_stock. Clients may read their shop's reservations (RLS).
revoke insert, update, delete on public.reservations from anon, authenticated;

-- H5: the auxiliary functions run inside reserve_stock (as its owner). No client role may call them.
revoke execute on function public.trim_blank_edges(text) from public, anon, authenticated;
revoke execute on function public.matching_reservation(public.reservations, uuid, integer) from public, anon, authenticated;

-- H6: a product with reservations keeps its history. The trigger gives the domain error (RS006) before
-- the foreign key could fail with a Postgres message; the restrict foreign key is the second barrier.
-- Consequence: a shop whose products have reservations cannot be deleted either (same domain error).
alter table public.reservations drop constraint reservations_product_same_shop;
alter table public.reservations
  add constraint reservations_product_same_shop
    foreign key (product_id, shop_id) references public.products (id, shop_id) on delete restrict;

create function public.keep_reserved_product_history()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.reservations as r where r.product_id = old.id) then
    raise exception 'El producto tiene reservas y no se puede borrar' using errcode = 'RS006';
  end if;
  return old;
end;
$$;

revoke execute on function public.keep_reserved_product_history() from public, anon, authenticated;

create trigger products_keep_reservation_history
  before delete on public.products
  for each row execute function public.keep_reserved_product_history();

-- H1 and H4: every argument arrives as JSON. PostgREST then never fails a cast before this body runs,
-- so a wrong type gets a domain error (RS001, RS002 or RS004) instead of a Postgres message (SEG-05).
-- The old signature (uuid, numeric, text) is dropped, so PostgREST sees a single reserve_stock.
drop function public.reserve_stock(uuid, numeric, text);

-- Domain error codes (reach the client as error.code):
--   RS001 quantity is not a JSON number that is an integer between 1 and 10000
--   RS002 idempotency key is not a JSON string, or is empty, blank or longer than 100 characters
--   RS003 not enough stock available
--   RS004 product id is not a canonical uuid, or the product is not in the caller's shop
--   RS005 the idempotency key was already used with another product or quantity
--   RS006 the product has reservations and cannot be deleted (trigger above)
create function public.reserve_stock(
  p_product_id jsonb,
  p_quantity jsonb,
  p_idempotency_key jsonb
)
returns public.reservations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_shop_id uuid;
  v_product_id uuid;
  v_quantity_value numeric;
  v_quantity integer;
  v_key text;
  v_reservation public.reservations;
begin
  if v_user_id is null then
    raise exception 'Hace falta iniciar sesión para reservar' using errcode = '42501';
  end if;

  select sm.shop_id into v_shop_id
  from public.shop_members as sm
  where sm.user_id = v_user_id;

  if v_shop_id is null then
    raise exception 'Tu usuario no pertenece a ninguna tienda' using errcode = '42501';
  end if;

  -- The type is checked before the value: a non-number never reaches the numeric cast.
  if jsonb_typeof(p_quantity) is distinct from 'number' then
    raise exception 'La cantidad debe ser un número entero entre 1 y 10.000' using errcode = 'RS001';
  end if;

  v_quantity_value := (p_quantity #>> '{}')::numeric;
  if v_quantity_value <> trunc(v_quantity_value) or v_quantity_value < 1 or v_quantity_value > 10000 then
    raise exception 'La cantidad debe ser un número entero entre 1 y 10.000' using errcode = 'RS001';
  end if;
  v_quantity := v_quantity_value::integer;

  if jsonb_typeof(p_idempotency_key) is distinct from 'string' then
    raise exception 'La clave de idempotencia debe tener entre 1 y 100 caracteres y no ser solo espacios'
      using errcode = 'RS002';
  end if;

  v_key := public.trim_blank_edges(p_idempotency_key #>> '{}');
  if char_length(v_key) < 1 or char_length(v_key) > 100 then
    raise exception 'La clave de idempotencia debe tener entre 1 y 100 caracteres y no ser solo espacios'
      using errcode = 'RS002';
  end if;

  -- A value that is not a canonical uuid cannot name a product of any shop: same answer as a missing product.
  if jsonb_typeof(p_product_id) is distinct from 'string'
    or (p_product_id #>> '{}') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  then
    raise exception 'Producto no encontrado' using errcode = 'RS004';
  end if;
  v_product_id := (p_product_id #>> '{}')::uuid;

  -- A repeated request is answered with its first result, before any stock check: a retry must not fail
  -- because the first call already took the stock.
  select r.* into v_reservation
  from public.reservations as r
  where r.shop_id = v_shop_id and r.idempotency_key = v_key;

  if found then
    return public.matching_reservation(v_reservation, v_product_id, v_quantity);
  end if;

  -- This statement is also the existence check. It locks the product row until the transaction ends,
  -- so a concurrent DELETE of the product waits and cannot commit between this check and the insert
  -- (the insert would otherwise fail on the foreign key with a Postgres message). It is not what limits
  -- the stock: the conditional update below does that, with or without this lock.
  perform 1
  from public.products as p
  where p.id = v_product_id and p.shop_id = v_shop_id
  for no key update;

  if not found then
    raise exception 'Producto no encontrado' using errcode = 'RS004';
  end if;

  -- ON CONFLICT: a concurrent call with the same key that commits first wins; this one gets no row back.
  insert into public.reservations (shop_id, product_id, quantity, status, idempotency_key, expires_at, created_by)
  values (v_shop_id, v_product_id, v_quantity, 'pending', v_key, now() + interval '24 hours', v_user_id)
  on conflict (shop_id, idempotency_key) do nothing
  returning * into v_reservation;

  if not found then
    select r.* into v_reservation
    from public.reservations as r
    where r.shop_id = v_shop_id and r.idempotency_key = v_key;

    return public.matching_reservation(v_reservation, v_product_id, v_quantity);
  end if;

  -- The check and the increment are one statement: under concurrency the second writer re-checks the
  -- row after the first one commits, so stock_reserved never passes stock_on_hand.
  update public.products as p
  set stock_reserved = p.stock_reserved + v_quantity,
      updated_at = now()
  where p.id = v_product_id
    and p.shop_id = v_shop_id
    and p.stock_on_hand - p.stock_reserved >= v_quantity;

  if not found then
    -- Raising aborts the transaction, so the reservation inserted above is rolled back with it.
    raise exception 'Stock insuficiente' using errcode = 'RS003';
  end if;

  return v_reservation;
end;
$$;

revoke execute on function public.reserve_stock(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.reserve_stock(jsonb, jsonb, jsonb) to authenticated;
