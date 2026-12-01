import "server-only";
import { SIGN_IN_REQUIRED_MESSAGE, translateDataError } from "../domain/data-errors";
import { type Decision, type NamedReservation, isNamedRefusal, namedRefusalMessage } from "../domain/decision-refusal";
import type { FormOutcome } from "../domain/form-state";
import { isReservationId, validateReservationInput, type ReservationValues } from "../domain/reservation-input";
import type { Result } from "../domain/result";
import { availableStock } from "../domain/stock";
import { failure } from "./failure";
import { getProduct, listProducts } from "./products";
import { getSession } from "./session";
import type { AppSupabaseClient } from "./types";

// Minimal shapes for the screens: never whole rows, and the product name instead of its id.
export type PendingReservationDto = { id: string; productName: string; quantity: number; expiresAt: string };
export type OrderDto = { id: string; productName: string; quantity: number; confirmedAt: string };

// Every function starts with the session check, so a visitor without session gets the same answer on every path.
// RLS limits each query to the caller's shop; another shop's reservation or product is simply not found.

// Codes that reserve_stock raises before it stores anything (RS001 to RS005, see the migrations). A refusal with one
// of these codes is final: nothing was stored. Any other error is an unknown result.
const RESERVATION_REFUSAL_CODES = new Set(["RS001", "RS002", "RS003", "RS004", "RS005"]);

// Validates first, then asks the database to reserve. The database answers a repeated key with the first reservation,
// so a double submit with the same key never takes the stock twice. Returns the reservation id.
export async function reserveStockFromForm(client: AppSupabaseClient, values: ReservationValues): Promise<FormOutcome<string>> {
  if (!(await getSession(client))) {
    return { ok: false, fieldErrors: {}, message: SIGN_IN_REQUIRED_MESSAGE };
  }
  const checked = validateReservationInput(values);
  if (!checked.ok) {
    return checked;
  }

  const { data, error } = await client.rpc("reserve_stock", {
    p_product_id: checked.value.productId,
    p_quantity: checked.value.quantity,
    p_idempotency_key: checked.value.idempotencyKey,
  });
  if (error) {
    if (error.code === "RS003") {
      return { ok: false, fieldErrors: {}, message: await insufficientStockMessage(client, checked.value.productId) };
    }
    // Any other failure may have stored the reservation (a cut, a timeout, a code we did not expect): the caller
    // keeps the key it sent, so the retry gets that reservation back and does not take the stock twice.
    return {
      ok: false,
      fieldErrors: {},
      message: failure(error, "other").message,
      resultUnknown: !RESERVATION_REFUSAL_CODES.has(error.code ?? ""),
    };
  }
  return { ok: true, value: data.id };
}

// Pending reservations, after the expired ones have given their stock back. The release runs on every load,
// so an expired reservation never shows as pending and its stock is available again.
export async function listPendingReservations(client: AppSupabaseClient): Promise<Result<PendingReservationDto[]>> {
  if (!(await getSession(client))) {
    return { ok: false, message: SIGN_IN_REQUIRED_MESSAGE };
  }
  const released = await client.rpc("release_expired_reservations");
  if (released.error) {
    return failure(released.error, "other");
  }

  const { data, error } = await client
    .from("reservations")
    .select("id, product_id, quantity, expires_at")
    .eq("status", "pending")
    .order("expires_at", { ascending: true });
  if (error) {
    return failure(error, "other");
  }
  const names = await productNames(client);
  if (!names.ok) {
    return names;
  }
  return {
    ok: true,
    value: data.map((row) => ({
      id: row.id,
      productName: names.value.get(row.product_id) ?? "Producto",
      quantity: row.quantity,
      expiresAt: row.expires_at,
    })),
  };
}

// The orders are the confirmed reservations. A confirmed reservation is not changed again, so updated_at is the
// moment it was confirmed (no extra column; checked in the migrations of T-04).
export async function listConfirmedReservations(client: AppSupabaseClient): Promise<Result<OrderDto[]>> {
  if (!(await getSession(client))) {
    return { ok: false, message: SIGN_IN_REQUIRED_MESSAGE };
  }
  const { data, error } = await client
    .from("reservations")
    .select("id, product_id, quantity, updated_at")
    .eq("status", "confirmed")
    .order("updated_at", { ascending: false });
  if (error) {
    return failure(error, "other");
  }
  const names = await productNames(client);
  if (!names.ok) {
    return names;
  }
  return {
    ok: true,
    value: data.map((row) => ({
      id: row.id,
      productName: names.value.get(row.product_id) ?? "Producto",
      quantity: row.quantity,
      confirmedAt: row.updated_at,
    })),
  };
}

export async function confirmReservationFromForm(client: AppSupabaseClient, reservationId: unknown): Promise<Result<null>> {
  if (!(await getSession(client))) {
    return refuse(SIGN_IN_REQUIRED_MESSAGE);
  }
  if (!isReservationId(reservationId)) {
    return refuse(translateDataError("RS008", "other"));
  }
  const { error } = await client.rpc("confirm_reservation", { p_reservation_id: reservationId });
  if (error) {
    return refusedDecision(client, "confirm", reservationId, error);
  }
  return { ok: true, value: null };
}

export async function cancelReservationFromForm(client: AppSupabaseClient, reservationId: unknown): Promise<Result<null>> {
  if (!(await getSession(client))) {
    return refuse(SIGN_IN_REQUIRED_MESSAGE);
  }
  if (!isReservationId(reservationId)) {
    return refuse(translateDataError("RS008", "other"));
  }
  const { error } = await client.rpc("cancel_reservation", { p_reservation_id: reservationId });
  if (error) {
    return refusedDecision(client, "cancel", reservationId, error);
  }
  return { ok: true, value: null };
}

// A refused decision names its reservation when the code says it was there and is not pending any more (T-10). The
// name and the quantity are read with the caller's own client, so another shop's reservation reads as nothing and the
// generic message of the code is shown, the same for a reservation that does not exist.
async function refusedDecision(
  client: AppSupabaseClient,
  decision: Decision,
  reservationId: string,
  error: { code?: string | null },
): Promise<Result<null>> {
  if (isNamedRefusal(error.code)) {
    const reservation = await readReservationName(client, reservationId);
    const message = reservation ? namedRefusalMessage(decision, error.code, reservation) : null;
    if (message) {
      return refuse(message);
    }
  }
  return failure(error, "other");
}

async function readReservationName(client: AppSupabaseClient, reservationId: string): Promise<NamedReservation | null> {
  const { data, error } = await client
    .from("reservations")
    .select("product_id, quantity")
    .eq("id", reservationId)
    .maybeSingle();
  if (error) {
    console.error("[datos] no se pudo leer la reserva para el aviso, código:", error.code ?? "sin código");
    return null;
  }
  if (!data) {
    return null;
  }
  const product = await getProduct(client, data.product_id);
  // A product that cannot be read leaves the notice generic: the reservation name is never guessed.
  if (!product.ok || !product.value) {
    return null;
  }
  return { productName: product.value.name, quantity: data.quantity };
}

// RS003 says there is not enough stock; the message also says how much is available now (criterion 3).
// If the product cannot be read, the plain message of the code is shown instead.
async function insufficientStockMessage(client: AppSupabaseClient, productId: string): Promise<string> {
  const product = await getProduct(client, productId);
  if (!product.ok || !product.value) {
    return translateDataError("RS003", "other");
  }
  const available = availableStock(product.value.stockOnHand, product.value.stockReserved);
  return `No hay stock suficiente. Disponibles ahora: ${available}`;
}

async function productNames(client: AppSupabaseClient): Promise<Result<Map<string, string>>> {
  const listed = await listProducts(client);
  if (!listed.ok) {
    return listed;
  }
  return { ok: true, value: new Map(listed.value.map((product) => [product.id, product.name])) };
}

function refuse(message: string): { ok: false; message: string } {
  return { ok: false, message };
}
