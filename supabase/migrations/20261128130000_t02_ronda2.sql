-- T-02 round 2 (Testing findings H1, H3, H6, H7).
-- A new migration, not an edit of 20261128120000: that one is part of the history of the bucle.

-- Whitespace in this file means: the ASCII space, tab, newline and CR, plus the no-break space (U+00A0)
-- and the ideographic space (U+3000). btrim() only strips the ASCII space, so it is not enough.

-- H1 + H3: create_shop normalises the name with the wider whitespace set, and turns the
-- unique violation of a race into the domain message, so no Postgres text reaches the client.
create or replace function public.create_shop(shop_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_name text := regexp_replace(shop_name, '^[\s 　]+|[\s 　]+$', '', 'g');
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

  begin
    insert into public.shops (name) values (v_name) returning id into v_shop_id;
    insert into public.shop_members (user_id, shop_id) values (v_user_id, v_shop_id);
  exception when unique_violation then
    -- Two concurrent calls from the same user: the primary key lets only one of them win.
    raise exception 'El usuario ya pertenece a una tienda' using errcode = '23505';
  end;

  return v_shop_id;
end;
$$;

-- The grants of 20261128120000 stay; they are restated so this file reads on its own.
revoke execute on function public.create_shop(text) from public, anon;
grant execute on function public.create_shop(text) to authenticated;

-- H6: the helper is only needed by authenticated users (policies and the owner's own queries).
revoke execute on function public.current_shop_id() from public, anon;
grant execute on function public.current_shop_id() to authenticated;

-- H7: a SKU is compared ignoring case, and it is stored without outer whitespace.
-- The check uses the same normalisation as create_shop, so the stored form is the normalised one.
alter table public.products
  add constraint products_sku_normalised
  check (sku = regexp_replace(sku, '^[\s 　]+|[\s 　]+$', '', 'g'));

alter table public.products drop constraint products_sku_unique_per_shop;
create unique index products_sku_unique_per_shop on public.products (shop_id, lower(sku));
