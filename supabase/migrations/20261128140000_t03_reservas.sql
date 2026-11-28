-- T-03: atomic and idempotent stock reservations (R1, R2).
-- A new migration: the T-02 migrations are already applied and are not edited.

-- Trims the edges of a text with the same whitespace set as create_shop (20261128130000):
-- ASCII whitespace, the no-break space U+00A0 and the ideographic space U+3000.
create function public.trim_blank_edges(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    value,
    '^[\s' || chr(160) || chr(12288) || ']+|[\s' || chr(160) || chr(12288) || ']+$',
    '',
    'g'
  );
$$;

-- Needed so that a reservation can reference a product of its own shop only (composite FK below).
alter table public.products
  add constraint products_id_shop_unique unique (id, shop_id);

-- Reservations: one row per request. Clients only read them; the function is the only writer.
-- Domain error codes used by reserve_stock (they reach the client as error.code, never Postgres text):
--   RS001 quantity is not an integer between 1 and 10000
--   RS002 idempotency key is empty, blank or longer than 100 characters
--   RS003 not enough stock available
--   RS004 product not found in the caller's shop (same answer for a product that does not exist)
--   RS005 the idempotency key was already used with another product or quantity
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  product_id uuid not null,
  quantity integer not null check (quantity > 0 and quantity <= 10000),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'cancelled', 'expired')),
  idempotency_key text not null
    check (
      char_length(idempotency_key) between 1 and 100
      and idempotency_key = public.trim_blank_edges(idempotency_key)
    ),
  expires_at timestamptz not null,
  -- restrict: a user with reservations cannot be deleted until they are settled (stock would drift otherwise).
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reservations_expires_after_creation check (expires_at > created_at),
  -- The composite key makes "product of another shop" impossible even if the function were bypassed.
  constraint reservations_product_same_shop
    foreign key (product_id, shop_id) references public.products (id, shop_id) on delete cascade,
  constraint reservations_idempotency_unique unique (shop_id, idempotency_key)
);

create index reservations_product_id_idx on public.reservations (product_id);

alter table public.reservations enable row level security;

create policy reservations_select_own_shop on public.reservations
  for select to authenticated
  using (shop_id = (select public.current_shop_id()));

create policy reservations_insert_denied on public.reservations
  for insert to authenticated
  with check (false);

create policy reservations_update_denied on public.reservations
  for update to authenticated
  using (false)
  with check (false);

create policy reservations_delete_denied on public.reservations
  for delete to authenticated
  using (false);

-- R1: stock_reserved moves only through reserve_stock. A client that could set it directly could
-- release stock that is still reserved and oversell. The other product columns keep their privilege.
revoke update on public.products from anon, authenticated;
grant update (name, sku, price_cents, stock_on_hand, low_stock_threshold, updated_at)
  on public.products to authenticated;

-- Returns the stored reservation only if it matches the request; otherwise the key was reused with other data.
create function public.matching_reservation(
  p_reservation public.reservations,
  p_product_id uuid,
  p_quantity integer
)
returns public.reservations
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_reservation.product_id <> p_product_id or p_reservation.quantity <> p_quantity then
    raise exception 'La clave de idempotencia ya se usó con otros datos' using errcode = 'RS005';
  end if;
  return p_reservation;
end;
$$;

-- Reserves stock for the caller's shop in one transaction.
-- security definer is needed because clients cannot insert into reservations (denied policy above);
-- the function therefore resolves the caller's shop itself and never trusts a shop id from the client.
create function public.reserve_stock(
  p_product_id uuid,
  p_quantity numeric,
  p_idempotency_key text
)
returns public.reservations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_shop_id uuid;
  v_quantity integer;
  v_key text := public.trim_blank_edges(p_idempotency_key);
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

  -- numeric, not integer: a decimal must reach this check and get the domain error, not a cast error.
  if p_quantity is null or p_quantity <> trunc(p_quantity) or p_quantity < 1 or p_quantity > 10000 then
    raise exception 'La cantidad debe ser un número entero entre 1 y 10.000' using errcode = 'RS001';
  end if;
  v_quantity := p_quantity::integer;

  if v_key is null or char_length(v_key) < 1 or char_length(v_key) > 100 then
    raise exception 'La clave de idempotencia debe tener entre 1 y 100 caracteres y no ser solo espacios'
      using errcode = 'RS002';
  end if;

  -- A repeated request is answered with its first result, before any stock check: a retry must not fail
  -- because the stock was already taken by the first call.
  select r.* into v_reservation
  from public.reservations as r
  where r.shop_id = v_shop_id and r.idempotency_key = v_key;

  if found then
    return public.matching_reservation(v_reservation, p_product_id, v_quantity);
  end if;

  -- Locks the product row until the end of the transaction: reservations for one product run one after
  -- another, and the product cannot disappear before the reservation is written. A foreign product
  -- finds no row here, so it gets the same answer as a product that does not exist.
  perform 1
  from public.products as p
  where p.id = p_product_id and p.shop_id = v_shop_id
  for no key update;

  if not found then
    raise exception 'Producto no encontrado' using errcode = 'RS004';
  end if;

  -- ON CONFLICT: a concurrent call with the same key that commits first wins; this one gets no row back.
  insert into public.reservations (shop_id, product_id, quantity, status, idempotency_key, expires_at, created_by)
  values (v_shop_id, p_product_id, v_quantity, 'pending', v_key, now() + interval '24 hours', v_user_id)
  on conflict (shop_id, idempotency_key) do nothing
  returning * into v_reservation;

  if not found then
    select r.* into v_reservation
    from public.reservations as r
    where r.shop_id = v_shop_id and r.idempotency_key = v_key;

    return public.matching_reservation(v_reservation, p_product_id, v_quantity);
  end if;

  -- The check and the increment are one statement: under concurrency the second writer re-checks the
  -- row after the first one commits, so stock_reserved never passes stock_on_hand.
  update public.products as p
  set stock_reserved = p.stock_reserved + v_quantity,
      updated_at = now()
  where p.id = p_product_id
    and p.shop_id = v_shop_id
    and p.stock_on_hand - p.stock_reserved >= v_quantity;

  if not found then
    -- Raising aborts the transaction, so the reservation inserted above is rolled back with it.
    raise exception 'Stock insuficiente' using errcode = 'RS003';
  end if;

  return v_reservation;
end;
$$;

revoke execute on function public.reserve_stock(uuid, numeric, text) from public, anon;
grant execute on function public.reserve_stock(uuid, numeric, text) to authenticated;
