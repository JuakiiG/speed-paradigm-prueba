-- T-03 round 4 (Testing R3-1, R3-2, R3-3, R3-4). A new migration: the earlier ones are applied and are not edited.
--
-- Why: with a text parameter, PostgREST converts the request body from its charset to Postgres text before the
-- function runs. Bytes that are not valid UTF-8 (or a charset that does not match them) fail there with a
-- Postgres message (22021), and no domain code can answer. The fix: one unnamed bytea parameter. PostgREST
-- passes the raw bytes through when the client sends Content-Type: application/octet-stream, and the bytes are
-- converted and parsed inside this function, where failures are caught and answered with RS007. Other content
-- types never reach the function: PostgREST answers PGRST202.
--
-- Public API: public.reserve_stock(bytea) only. The body is the UTF-8 bytes of one JSON object with exactly
-- these keys, each given once:
--   p_product_id, p_quantity, p_idempotency_key
-- Client code (T-05) calls it with POST /rest/v1/rpc/reserve_stock and Content-Type: application/octet-stream.
-- supabase-js sends application/json and gets PGRST202, so the app must send this request itself.
--
-- RS007 covers every refusal of the request itself: bytes that are not UTF-8, a BOM, a NUL byte, JSON that does
-- not parse (including numbers that overflow and nesting that is too deep), a top-level value that is not an
-- object, an extra key, or a key given twice (the JSON text would otherwise keep only the last value).
-- RS001 to RS006 keep their meaning from earlier rounds and reach the client unchanged.

-- The round-3 text entry point goes away: one public reserve_stock, and it takes bytes.
drop function public.reserve_stock(text);

create function public.reserve_stock(bytea)
returns public.reservations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_text text;
  v_args jsonb;
  v_pairs json;
begin
  -- Conversion and parsing are the only steps that may fail on the bytes, so they are the only steps inside
  -- this block. The json parse keeps duplicate keys, which the jsonb parse would silently merge.
  begin
    v_text := convert_from($1, 'UTF8');
    v_args := v_text::jsonb;
    v_pairs := v_text::json;
  exception when others then
    raise exception 'La petición no tiene el formato esperado' using errcode = 'RS007';
  end;

  if jsonb_typeof(v_args) is distinct from 'object' then
    raise exception 'La petición no tiene el formato esperado' using errcode = 'RS007';
  end if;

  if exists (
    select 1
    from json_object_keys(v_pairs) as k(key)
    where k.key not in ('p_product_id', 'p_quantity', 'p_idempotency_key')
  ) then
    raise exception 'La petición no tiene el formato esperado' using errcode = 'RS007';
  end if;

  if exists (
    select 1
    from json_object_keys(v_pairs) as k(key)
    group by k.key
    having count(*) > 1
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

revoke execute on function public.reserve_stock(bytea) from public, anon;
grant execute on function public.reserve_stock(bytea) to authenticated;
