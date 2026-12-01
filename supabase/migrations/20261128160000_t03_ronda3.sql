-- T-03 round 3 (Testing R2-1, R2-2). A new migration: the earlier ones are applied and are not edited.
--
-- Why: PostgREST parses a JSON body before the function runs, so a huge number, a deep array, a \u0000
-- escape or broken JSON fail there with a Postgres message (or a 500), and no domain code can answer.
-- The fix: the public function takes one unnamed text parameter. PostgREST then passes the body through
-- as text (the client sends Content-Type: text/plain), and the parse happens inside this function, where
-- its failures can be caught and answered with the domain code RS007.
--
-- Public API: public.reserve_stock(text) only. The body is one JSON object with the keys
--   p_product_id, p_quantity, p_idempotency_key
-- and no other keys. Client code (T-05) calls it with POST /rest/v1/rpc/reserve_stock and
-- Content-Type: text/plain;charset=utf-8. The JS client sends application/json and gets PGRST202, so
-- the call must set that header itself (see tests/db/support/reserve.ts).
--
-- Domain error codes added in this round:
--   RS007 the request is not a JSON object with the three expected keys: unparseable, too large or too
--         deep, a \u0000 escape, an array or scalar at the top level, or an extra key.
-- RS001 to RS006 keep their meaning from 20261128150000 and reach the client unchanged.

-- The round-2 function keeps its logic. It becomes internal: no client role can run it.
alter function public.reserve_stock(jsonb, jsonb, jsonb) rename to reserve_stock_checked;
alter function public.reserve_stock_checked(jsonb, jsonb, jsonb) security invoker;
revoke execute on function public.reserve_stock_checked(jsonb, jsonb, jsonb) from public, anon, authenticated;

create function public.reserve_stock(text)
returns public.reservations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_args jsonb;
begin
  -- The parse is the only step that may fail on the input, so it is the only step inside this block.
  -- Any failure here (overflow, depth, \u0000, a surrogate, broken JSON, an empty body) becomes RS007.
  begin
    v_args := $1::jsonb;
  exception when others then
    raise exception 'La petición no tiene el formato esperado' using errcode = 'RS007';
  end;

  if jsonb_typeof(v_args) is distinct from 'object' then
    raise exception 'La petición no tiene el formato esperado' using errcode = 'RS007';
  end if;

  if exists (
    select 1
    from jsonb_object_keys(v_args) as k(key)
    where k.key not in ('p_product_id', 'p_quantity', 'p_idempotency_key')
  ) then
    raise exception 'La petición no tiene el formato esperado' using errcode = 'RS007';
  end if;

  -- A missing key arrives as SQL null and gets its own domain code (RS001, RS002 or RS004) in the checks.
  return public.reserve_stock_checked(
    v_args -> 'p_product_id',
    v_args -> 'p_quantity',
    v_args -> 'p_idempotency_key'
  );
end;
$$;

revoke execute on function public.reserve_stock(text) from public, anon;
grant execute on function public.reserve_stock(text) to authenticated;
