-- T-02: shops, memberships and products, with RLS on every table.
-- A user belongs to exactly one shop. Every policy is keyed on auth.uid(),
-- never on data sent by the client.

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now()
);

-- The primary key on user_id is what limits a user to one shop.
create table public.shop_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  shop_id uuid not null references public.shops (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  sku text not null check (char_length(sku) between 1 and 64),
  price_cents integer not null check (price_cents >= 0),
  stock_on_hand integer not null check (stock_on_hand >= 0),
  stock_reserved integer not null default 0 check (stock_reserved >= 0),
  low_stock_threshold integer not null default 0 check (low_stock_threshold >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_reserved_within_on_hand check (stock_reserved <= stock_on_hand),
  constraint products_sku_unique_per_shop unique (shop_id, sku)
);

-- Shop of the calling user, or null. Security invoker: it reads shop_members under
-- the caller's own RLS, which only exposes the caller's own row.
create function public.current_shop_id()
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select sm.shop_id
  from public.shop_members as sm
  where sm.user_id = (select auth.uid());
$$;

-- Creates a shop and its membership in one transaction.
-- security definer is needed because clients cannot insert into shop_members
-- directly (see the denied policies below); the function therefore checks the
-- caller itself instead of relying on RLS.
create function public.create_shop(shop_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_name text := btrim(shop_name);
  v_shop_id uuid;
begin
  if v_user_id is null then
    raise exception 'Hace falta iniciar sesión para crear una tienda' using errcode = '28000';
  end if;

  if v_name is null or char_length(v_name) not between 1 and 120 then
    raise exception 'El nombre de la tienda debe tener entre 1 y 120 caracteres' using errcode = '22023';
  end if;

  if exists (select 1 from public.shop_members where user_id = v_user_id) then
    raise exception 'El usuario ya pertenece a una tienda' using errcode = '23505';
  end if;

  insert into public.shops (name) values (v_name) returning id into v_shop_id;
  insert into public.shop_members (user_id, shop_id) values (v_user_id, v_shop_id);

  return v_shop_id;
end;
$$;

revoke execute on function public.create_shop(text) from public, anon;
grant execute on function public.create_shop(text) to authenticated;

alter table public.shops enable row level security;
alter table public.shop_members enable row level security;
alter table public.products enable row level security;

-- shops: read own shop; creation goes through create_shop; no direct writes.
create policy shops_select_own on public.shops
  for select to authenticated
  using (id = (select public.current_shop_id()));

create policy shops_insert_denied on public.shops
  for insert to authenticated
  with check (false);

create policy shops_update_denied on public.shops
  for update to authenticated
  using (false)
  with check (false);

create policy shops_delete_denied on public.shops
  for delete to authenticated
  using (false);

-- shop_members: read own membership only; memberships are created by create_shop.
create policy shop_members_select_own on public.shop_members
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy shop_members_insert_denied on public.shop_members
  for insert to authenticated
  with check (false);

create policy shop_members_update_denied on public.shop_members
  for update to authenticated
  using (false)
  with check (false);

create policy shop_members_delete_denied on public.shop_members
  for delete to authenticated
  using (false);

-- products: everything is limited to the caller's shop. The update check also
-- stops a product from being moved into another shop.
create policy products_select_own_shop on public.products
  for select to authenticated
  using (shop_id = (select public.current_shop_id()));

create policy products_insert_own_shop on public.products
  for insert to authenticated
  with check (shop_id = (select public.current_shop_id()));

create policy products_update_own_shop on public.products
  for update to authenticated
  using (shop_id = (select public.current_shop_id()))
  with check (shop_id = (select public.current_shop_id()));

create policy products_delete_own_shop on public.products
  for delete to authenticated
  using (shop_id = (select public.current_shop_id()));
