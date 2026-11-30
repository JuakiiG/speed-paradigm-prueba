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
import type { AppSupabaseClient } from "../../src/lib/data/types";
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

    // T-10 (criterion 1): the notice now names the reservation. Only the expectation of the message changed (the
    // refusal and the unchanged stock are still checked below).
    expect(await confirmReservationFromForm(alice.client, reservationId)).toEqual({
      ok: false,
      message: "No se pudo confirmar la reserva de Producto LAT-1 (4 uds): ha caducado.",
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

// T-09 round 2 (criterion 6): the reservation is stored, but its answer is lost (a cut between the app and the
// database, or a code we did not expect). The form sends the same key again, so the retry must get that reservation
// back and take the stock once. The first call really runs against the database; only its answer is replaced by an
// error without a code.
function losingTheFirstAnswer(client: AppSupabaseClient, code = ""): AppSupabaseClient {
  let lost = false;
  return new Proxy(client, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target);
      if (prop !== "rpc") return value;
      return new Proxy(target.rpc, {
        apply(rpc, _thisArg, args) {
          const call = Reflect.apply(rpc, target, args);
          if (lost || args[0] !== "reserve_stock") return call;
          lost = true;
          return call.then(() => ({ data: null, error: { code, message: "corte entre la app y la base" } }));
        },
      });
    },
  });
}

describe("reservar con resultado desconocido (T-09 ronda 2 · criterio 6)", () => {
  it("the retry with the same key gets the reservation already stored, and the stock is taken once", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "DES-1", 5);
    const key = randomUUID();

    const lost = await reserveStockFromForm(losingTheFirstAnswer(alice.client), form(productId, "2", key));
    expect(lost).toMatchObject({ ok: false, resultUnknown: true });
    expect((await stockOf(alice, productId)).stock_reserved).toBe(2);

    const retry = await reserveStockFromForm(alice.client, form(productId, "2", key));
    expect(retry.ok).toBe(true);
    expect((await stockOf(alice, productId)).stock_reserved).toBe(2);
    const pending = await listPendingReservations(alice.client);
    expect(pending.ok && pending.value.filter((row) => row.productName === "Producto DES-1").length).toBe(1);
  });

  // Control: a retry with a NEW key takes the stock a second time, so the test above would catch a lost key.
  it("control: a retry with a new key takes the stock a second time", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "DES-2", 5);

    await reserveStockFromForm(losingTheFirstAnswer(alice.client), form(productId, "2", randomUUID()));
    const retry = await reserveStockFromForm(alice.client, form(productId, "2", randomUUID()));

    expect(retry.ok).toBe(true);
    expect((await stockOf(alice, productId)).stock_reserved).toBe(4);
  });
});

// T-09 round 3 (H1 of Testing, TST-01): the classification of a failed reserve_stock call by its code. Each case makes
// the database answer for real (no double of the data layer). A final refusal (RS003, RS004, RS005) must NOT set
// resultUnknown; a code we did not expect MUST set it. Testing's mutations X1 (every error unknown), X2 (RS005 leaves
// the refusal set) and X3 (RS003 unknown) each break one of these.
describe("clasificación de los rechazos de reservar por código (T-09 ronda 3 · H1)", () => {
  it("RS003 (not enough stock, real) is a final refusal: resultUnknown is not set, and nothing is stored", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "CLS-3", 5);

    const outcome = await reserveStockFromForm(alice.client, form(productId, "9"));

    if (outcome.ok) throw new Error("con 5 en stock, pedir 9 debe rechazarse");
    expect(outcome.message).toBe("No hay stock suficiente. Disponibles ahora: 5");
    expect(outcome.resultUnknown).toBeFalsy();
    expect((await stockOf(alice, productId)).stock_reserved).toBe(0);
  });

  it("RS004 (product of another shop, real) is a final refusal: resultUnknown is not set", async () => {
    const { alice, bob, bobShopId } = await setUpTwoShops();
    const bobProduct = await insertProduct(bob, bobShopId, "CLS-4", 5);

    const outcome = await reserveStockFromForm(alice.client, form(bobProduct, "1"));

    if (outcome.ok) throw new Error("el producto de otra tienda debe rechazarse");
    expect(outcome.message).toBe(NOT_FOUND_PRODUCT);
    expect(outcome.resultUnknown).toBeFalsy();
  });

  it("RS005 (key already used with other data, real) is a final refusal: resultUnknown is not set", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "CLS-5", 5);
    const key = randomUUID();
    expect((await reserveStockFromForm(alice.client, form(productId, "1", key))).ok).toBe(true);

    const outcome = await reserveStockFromForm(alice.client, form(productId, "2", key));

    if (outcome.ok) throw new Error("la misma clave con otra cantidad debe rechazarse");
    expect(outcome.message).toBe("Esa reserva ya se hizo con otros datos");
    expect(outcome.resultUnknown).toBeFalsy();
    expect((await stockOf(alice, productId)).stock_reserved).toBe(1);
  });

  it("a code we did not expect (XX999) is an unknown result: resultUnknown is true, and the stored change is kept", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "CLS-U", 5);

    const outcome = await reserveStockFromForm(losingTheFirstAnswer(alice.client, "XX999"), form(productId, "2"));

    expect(outcome).toMatchObject({ ok: false, resultUnknown: true });
    expect((await stockOf(alice, productId)).stock_reserved).toBe(2);
  });
});
