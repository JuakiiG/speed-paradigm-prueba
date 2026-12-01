import type { SupabaseClient } from "@supabase/supabase-js";
import type { TestUser } from "./fixtures";
import type { Reservation } from "./reserve";

// Calls the T-04 lifecycle functions the way the app will: supabase-js rpc with named arguments.
// Errors keep only the code and the message the function wrote for the user.
export type LifecycleOutcome = { data: Reservation | null; error: { code: string; message: string } | null };
export type ReleaseOutcome = { data: number | null; error: { code: string; message: string } | null };

export async function confirmReservation(client: SupabaseClient, reservationId: string): Promise<LifecycleOutcome> {
  return changeReservation(client, "confirm_reservation", reservationId);
}

export async function cancelReservation(client: SupabaseClient, reservationId: string): Promise<LifecycleOutcome> {
  return changeReservation(client, "cancel_reservation", reservationId);
}

async function changeReservation(
  client: SupabaseClient,
  fn: "confirm_reservation" | "cancel_reservation",
  reservationId: string,
): Promise<LifecycleOutcome> {
  const { data, error } = await client.rpc(fn, { p_reservation_id: reservationId });
  if (error) {
    return { data: null, error: { code: error.code, message: error.message } };
  }
  return { data, error: null };
}

export async function releaseExpiredReservations(client: SupabaseClient): Promise<ReleaseOutcome> {
  const { data, error } = await client.rpc("release_expired_reservations");
  if (error) {
    return { data: null, error: { code: error.code, message: error.message } };
  }
  return { data, error: null };
}

// Reads the stock of a product as its owner. A missing row is a failed setup, not a stock value.
export async function stockOf(user: TestUser, productId: string) {
  const { data, error } = await user.client
    .from("products")
    .select("stock_on_hand, stock_reserved")
    .eq("id", productId)
    .single();
  if (error || !data) {
    throw new Error(`no se pudo leer el stock del producto: ${error?.message ?? "sin fila"}`);
  }
  return data;
}

// Reads the status of one reservation as its owner (RLS shows it to the shop).
export async function statusOf(user: TestUser, reservationId: string): Promise<string> {
  const { data, error } = await user.client.from("reservations").select("status").eq("id", reservationId).single();
  if (error || !data) {
    throw new Error(`no se pudo leer la reserva: ${error?.message ?? "sin fila"}`);
  }
  return data.status;
}
