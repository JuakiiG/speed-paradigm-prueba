import type { SupabaseClient } from "@supabase/supabase-js";

// Calls public.reserve_stock the way the app does: supabase-js rpc with the three named arguments (T-03b).
// The result keeps only the fields the tests check, so a change of the reservation row shows up here.
export type Reservation = { id: string; product_id: string; quantity: number; status: string };

export type ReserveOutcome = {
  data: Reservation | null;
  error: { code: string; message: string } | null;
};

export async function reserveStock(
  client: SupabaseClient,
  productId: string,
  quantity: number,
  idempotencyKey: string,
): Promise<ReserveOutcome> {
  const { data, error } = await client.rpc("reserve_stock", {
    p_product_id: productId,
    p_quantity: quantity,
    p_idempotency_key: idempotencyKey,
  });
  if (error) {
    return { data: null, error: { code: error.code, message: error.message } };
  }
  return { data, error: null };
}
