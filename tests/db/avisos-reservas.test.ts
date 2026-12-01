import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { cancelReservationFromForm, confirmReservationFromForm, reserveStockFromForm } from "../../src/lib/data/reservations";
import { insertProduct, setUpTwoShops, type TestUser } from "./support/fixtures";
import { backdateReservations } from "./support/tiempo";

// T-10 criteria 1 and 5. A refused decision names its reservation (product and quantity), read on the server with the
// user's own client (RLS). A reservation of another shop gets the generic answer, with no product name (R3).
const NOT_FOUND = "Reserva no encontrada";

async function reserve(user: TestUser, productId: string, quantity: number): Promise<string> {
  const result = await reserveStockFromForm(user.client, { productId, quantity: String(quantity), idempotencyKey: randomUUID() });
  if (!result.ok) {
    throw new Error(`la reserva de preparación no se aceptó: ${result.message ?? "sin mensaje"}`);
  }
  return result.value;
}

describe("aviso de una decisión rechazada (T-10 · criterios 1 y 5)", () => {
  // Cancelling a cancelled reservation is answered as done (the database is idempotent there), so the refusal to
  // name is a confirmed reservation that someone tries to cancel.
  it("a cancellation of a confirmed reservation names the product and the quantity (positive control: the owner's own reservation)", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "AV-1");
    const reservationId = await reserve(alice, productId, 2);
    expect(await confirmReservationFromForm(alice.client, reservationId)).toEqual({ ok: true, value: null });

    expect(await cancelReservationFromForm(alice.client, reservationId)).toEqual({
      ok: false,
      message: "No se pudo cancelar la reserva de Producto AV-1 (2 uds): ya no está pendiente.",
    });
  });

  it("a confirmation of an expired reservation names it as expired", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "AV-2");
    const reservationId = await reserve(alice, productId, 3);
    await backdateReservations([reservationId]);

    expect(await confirmReservationFromForm(alice.client, reservationId)).toEqual({
      ok: false,
      message: "No se pudo confirmar la reserva de Producto AV-2 (3 uds): ha caducado.",
    });
  });

  it("another shop's pending reservation gets the generic answer, without its product name; the owner's refusal names it", async () => {
    const { alice, bob, bobShopId } = await setUpTwoShops();
    const bobProduct = await insertProduct(bob, bobShopId, "AV-3");
    const bobReservation = await reserve(bob, bobProduct, 2);

    const foreign = await cancelReservationFromForm(alice.client, bobReservation);
    expect(foreign).toEqual({ ok: false, message: NOT_FOUND });

    expect(await confirmReservationFromForm(bob.client, bobReservation)).toEqual({ ok: true, value: null });
    expect(await cancelReservationFromForm(bob.client, bobReservation)).toEqual({
      ok: false,
      message: "No se pudo cancelar la reserva de Producto AV-3 (2 uds): ya no está pendiente.",
    });
  });
  // T-10 round 2 (m1 of Testing): a CONFIRMED reservation of another shop. Same generic answer, no product name; the
  // owner's refusal on the same reservation names it (positive control).
  it("another shop's confirmed reservation gets the generic answer, without its product name", async () => {
    const { alice, bob, bobShopId } = await setUpTwoShops();
    const bobProduct = await insertProduct(bob, bobShopId, "AV-4");
    const bobReservation = await reserve(bob, bobProduct, 2);
    expect(await confirmReservationFromForm(bob.client, bobReservation)).toEqual({ ok: true, value: null });

    expect(await cancelReservationFromForm(alice.client, bobReservation)).toEqual({ ok: false, message: NOT_FOUND });
    expect(await cancelReservationFromForm(bob.client, bobReservation)).toEqual({
      ok: false,
      message: "No se pudo cancelar la reserva de Producto AV-4 (2 uds): ya no está pendiente.",
    });
  });
});
