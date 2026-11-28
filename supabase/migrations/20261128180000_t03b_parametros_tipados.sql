-- T-03b: the public reserve_stock takes the three typed arguments the app sends (uuid, integer, text).
-- A new migration: the earlier ones are applied and are not edited.
--
-- Why: the jsonb, text and bytea entry points of T-03 existed to answer requests the app never sends
-- (SEG-05 was narrowed after round 4). What matters stays: the checks of reserve_stock_checked (round 2)
-- run in the database, the function is the only writer of reservations, RLS and the grants are unchanged.
--
-- Domain codes come from reserve_stock_checked and reach the client unchanged:
--   RS001 quantity is not an integer between 1 and 10000
--   RS002 idempotency key is empty, blank or longer than 100 characters
--   RS003 not enough stock available
--   RS004 product not found in the caller's shop (same answer for a product that does not exist)
--   RS005 the idempotency key was already used with another product or quantity
--   RS006 the product has reservations and cannot be deleted (trigger, 20261128170000)
-- RS007 is retired with the bytea entry point (20261128170000 stays as it was applied).

-- The round-4 entry point goes away: one public reserve_stock, with typed arguments.
drop function public.reserve_stock(bytea);

-- security definer: clients cannot write reservations (denied policies), so the insert runs as the owner
-- inside reserve_stock_checked. The caller's identity and shop are still resolved there from auth.uid().
create function public.reserve_stock(
  p_product_id uuid,
  p_quantity integer,
  p_idempotency_key text
)
returns public.reservations
language sql
security definer
set search_path = ''
as $$
  select public.reserve_stock_checked(
    to_jsonb(p_product_id),
    to_jsonb(p_quantity),
    to_jsonb(p_idempotency_key)
  );
$$;

revoke execute on function public.reserve_stock(uuid, integer, text) from public, anon;
grant execute on function public.reserve_stock(uuid, integer, text) to authenticated;
