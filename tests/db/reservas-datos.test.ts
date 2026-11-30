import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  cancelReservationFromForm,
  confirmReservationFromForm,
  listConfirmedReservations,
  listPendingReservations,
  reserveStockFromForm,
} from "../../src/lib/data/reservations";
import { createAnonClient, createShopFor, insertProduct, setUpTwoShops, signUpUser, type TestUser } from "./support/fixtures";
import { stockOf } from "./support/ciclo";
import { backdateReservations } from "./support/tiempo";

// T-07 criteria 1–5 and 7, with two users of two shops (R3). Each test prepares its own shop and product.
const SIGN_IN = "Inicia sesión para continuar";
const NOT_FOUND_PRODUCT = "Producto no encontrado";
const NOT_FOUND_RESERVATION = "Reserva no encontrada";

function form(productId: string, quantity: unknown, idempotencyKey = randomUUID()) {
  return { productId, quantity, idempotencyKey };
}

async function reserve(user: TestUser, productId: string, quantity: number): Promise<string> {
  const result = await reserveStockFromForm(user.client, form(productId, String(quantity)));
  if (!result.ok) {
    throw new Error(`la reserva de preparación no se aceptó: ${result.message ?? "sin mensaje"}`);
  }
  return result.value;
}

describe("datos de reservas (T-07 · criterio 7): sin sesión, otra tienda y dueño", () => {
  it("without a session, reserving, confirming, cancelling and listing are refused with the sign-in message", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "SES-1");
    const anon = createAnonClient();

    expect(await reserveStockFromForm(anon, form(productId, "1"))).toMatchObject({ ok: false, message: SIGN_IN });
    expect(await confirmReservationFromForm(anon, randomUUID())).toEqual({ ok: false, message: SIGN_IN });
    expect(await cancelReservationFromForm(anon, randomUUID())).toEqual({ ok: false, message: SIGN_IN });
    expect(await listPendingReservations(anon)).toEqual({ ok: false, message: SIGN_IN });
    expect(await listConfirmedReservations(anon)).toEqual({ ok: false, message: SIGN_IN });
  });

  it("another shop's product gets the same answer as a product that does not exist", async () => {
    const { alice, bob, bobShopId } = await setUpTwoShops();
    const bobProduct = await insertProduct(bob, bobShopId, "AJE-1");

    const foreign = await reserveStockFromForm(alice.client, form(bobProduct, "1"));
    const missing = await reserveStockFromForm(alice.client, form(randomUUID(), "1"));

    expect(foreign).toMatchObject({ ok: false, message: NOT_FOUND_PRODUCT });
    expect(missing).toMatchObject({ ok: false, message: NOT_FOUND_PRODUCT });
    expect((await stockOf(bob, bobProduct)).stock_reserved).toBe(0);
  });

  it("another shop's reservation cannot be confirmed or cancelled, and gets the same answer as a missing one", async () => {
    const { alice, bob, bobShopId } = await setUpTwoShops();
    const bobProduct = await insertProduct(bob, bobShopId, "AJE-2");
    const bobReservation = await reserve(bob, bobProduct, 2);

    const confirmForeign = await confirmReservationFromForm(alice.client, bobReservation);
    const confirmMissing = await confirmReservationFromForm(alice.client, randomUUID());
    const cancelForeign = await cancelReservationFromForm(alice.client, bobReservation);
    const cancelMissing = await cancelReservationFromForm(alice.client, randomUUID());

    expect(confirmForeign).toEqual({ ok: false, message: NOT_FOUND_RESERVATION });
    expect(confirmMissing).toEqual({ ok: false, message: NOT_FOUND_RESERVATION });
    expect(cancelForeign).toEqual({ ok: false, message: NOT_FOUND_RESERVATION });
    expect(cancelMissing).toEqual({ ok: false, message: NOT_FOUND_RESERVATION });
    expect((await stockOf(bob, bobProduct)).stock_reserved).toBe(2);
  });

  it("the owner reserves (positive control) and sees the reservation as pending, with its expiry", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "DUE-1");

    const reservationId = await reserve(alice, productId, 3);
    const pending = await listPendingReservations(alice.client);

    expect(pending.ok).toBe(true);
    if (!pending.ok) {
      return;
    }
    const mine = pending.value.find((row) => row.id === reservationId);
    expect(mine).toMatchObject({ quantity: 3, productName: "Producto DUE-1" });
    expect(typeof mine?.expiresAt).toBe("string");
    expect((await stockOf(alice, productId)).stock_reserved).toBe(3);
  });

  // H1 (criterion 7): the orders list is isolated like the pending list. Each shop sees its own order and nothing of the other.
  it("the orders list shows each shop only its own orders (positive control on both sides)", async () => {
    const { alice, bob, aliceShopId, bobShopId } = await setUpTwoShops();
    const aliceProduct = await insertProduct(alice, aliceShopId, "PED-A");
    const bobProduct = await insertProduct(bob, bobShopId, "PED-B");
    const aliceOrder = await reserve(alice, aliceProduct, 2);
    const bobOrder = await reserve(bob, bobProduct, 3);
    expect(await confirmReservationFromForm(alice.client, aliceOrder)).toEqual({ ok: true, value: null });
    expect(await confirmReservationFromForm(bob.client, bobOrder)).toEqual({ ok: true, value: null });

    const aliceOrders = await listConfirmedReservations(alice.client);
    const bobOrders = await listConfirmedReservations(bob.client);

    expect(aliceOrders.ok && aliceOrders.value.map((order) => order.id)).toEqual([aliceOrder]);
    expect(bobOrders.ok && bobOrders.value.map((order) => order.id)).toEqual([bobOrder]);
  });
});

// m1 (SEG-02, TST-01): the data layer refuses without a session before it calls the database. The database would also
// refuse (42501 with the same message), so the answer alone cannot prove the guard: the spies show no call was made.
describe("guarda de sesión de la capa de datos (T-07 · m1)", () => {
  it("every function refuses without a session and makes no call to the database", async () => {
    const anon = createAnonClient();
    const rpc = vi.spyOn(anon, "rpc");
    const from = vi.spyOn(anon, "from");

    const results = [
      await reserveStockFromForm(anon, form(randomUUID(), "1")),
      await listPendingReservations(anon),
      await listConfirmedReservations(anon),
      await confirmReservationFromForm(anon, randomUUID()),
      await cancelReservationFromForm(anon, randomUUID()),
    ];

    expect(results.map((result) => (result.ok ? null : result.message))).toEqual([SIGN_IN, SIGN_IN, SIGN_IN, SIGN_IN, SIGN_IN]);
    expect(rpc).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });
});

describe("reservar (T-07 · criterios 1, 2 y 3)", () => {
  it("the same key twice, in series and at once, makes one reservation and takes the stock once", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "IDE-1");
    const key = randomUUID();

    const first = await reserveStockFromForm(alice.client, form(productId, "3", key));
    const second = await reserveStockFromForm(alice.client, form(productId, "3", key));
    const burst = await Promise.all(Array.from({ length: 3 }, () => reserveStockFromForm(alice.client, form(productId, "3", key))));

    expect(first.ok && second.ok).toBe(true);
    const id = first.ok ? first.value : "";
    expect(second).toEqual({ ok: true, value: id });
    for (const outcome of burst) {
      expect(outcome).toEqual({ ok: true, value: id });
    }
    expect((await stockOf(alice, productId)).stock_reserved).toBe(3);
    const pending = await listPendingReservations(alice.client);
    expect(pending.ok && pending.value.filter((row) => row.id === id)).toHaveLength(1);
  });

  it("refuses more than the available stock, says how much is available, and changes nothing", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "STO-1", 10);
    await reserve(alice, productId, 4);

    const refused = await reserveStockFromForm(alice.client, form(productId, "7"));

    expect(refused).toMatchObject({ ok: false, message: "No hay stock suficiente. Disponibles ahora: 6" });
    expect((await stockOf(alice, productId)).stock_reserved).toBe(4);
  });

  it("refuses an invalid quantity before the database, with a message on the field, and reserves nothing", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "VAL-1");

    for (const quantity of ["0", "1.5", "10001", null, undefined]) {
      const refused = await reserveStockFromForm(alice.client, form(productId, quantity));
      expect(refused.ok).toBe(false);
      expect(!refused.ok && refused.fieldErrors.quantity).toBeTruthy();
    }
    expect((await stockOf(alice, productId)).stock_reserved).toBe(0);
  });
});

describe("confirmar, cancelar y caducar (T-07 · criterios 4 y 5)", () => {
  it("confirming turns the reservation into an order: it leaves the pending list and shows in the orders", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "CON-1", 10);
    const reservationId = await reserve(alice, productId, 2);

    expect(await confirmReservationFromForm(alice.client, reservationId)).toEqual({ ok: true, value: null });
    expect(await confirmReservationFromForm(alice.client, reservationId)).toEqual({ ok: true, value: null });

    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 8, stock_reserved: 0 });
    const pending = await listPendingReservations(alice.client);
    expect(pending.ok && pending.value.some((row) => row.id === reservationId)).toBe(false);
    const orders = await listConfirmedReservations(alice.client);
    expect(orders.ok && orders.value.find((row) => row.id === reservationId)).toMatchObject({
      quantity: 2,
      productName: "Producto CON-1",
    });
  });

  it("cancelling gives the stock back and the reservation leaves the pending list", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "CAN-1", 10);
    const reservationId = await reserve(alice, productId, 5);

    expect(await cancelReservationFromForm(alice.client, reservationId)).toEqual({ ok: true, value: null });

    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });
    const pending = await listPendingReservations(alice.client);
    expect(pending.ok && pending.value.some((row) => row.id === reservationId)).toBe(false);
  });

  it("an expired reservation leaves the pending list when it is loaded, and its stock is available again", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "EXP-1", 10);
    const reservationId = await reserve(alice, productId, 4);
    await backdateReservations([reservationId]);

    const pending = await listPendingReservations(alice.client);

    expect(pending.ok && pending.value.some((row) => row.id === reservationId)).toBe(false);
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });
  });

  it("confirming a reservation whose time is up is refused with its message and changes nothing", async () => {
    // H4: this test needs one user only. Each sign-up and the backdating CLI call cost seconds, and the db project
    // has the shared 10 s limit, so the test does not create a second user it never uses.
    const alice = await signUpUser();
    const aliceShopId = await createShopFor(alice, "Tienda de Alicia");
    const productId = await insertProduct(alice, aliceShopId, "LAT-1", 10);
    const reservationId = await reserve(alice, productId, 4);
    await backdateReservations([reservationId]);

    expect(await confirmReservationFromForm(alice.client, reservationId)).toEqual({
      ok: false,
      message: "La reserva ha caducado",
    });
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 4 });
  });

  it("a user of another shop never sees the pending reservations of this shop", async () => {
    const { alice, bob, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "ISO-1");
    const reservationId = await reserve(alice, productId, 1);

    // Positive control: the owner sees the reservation in the same test, so an empty list cannot pass for isolation.
    const ownPending = await listPendingReservations(alice.client);
    expect(ownPending.ok && ownPending.value.some((row) => row.id === reservationId)).toBe(true);

    const bobPending = await listPendingReservations(bob.client);
    expect(bobPending.ok && bobPending.value.some((row) => row.id === reservationId)).toBe(false);
  });
});
