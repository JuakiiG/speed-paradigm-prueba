import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createAnonClient, createShopFor, insertProduct, setUpTwoShops, signUpUser, type TestUser } from "./support/fixtures";
import { reserveStock } from "./support/reserve";
import {
  cancelReservation,
  confirmReservation,
  releaseExpiredReservations,
  statusOf,
  stockOf,
} from "./support/ciclo";
import { backdateReservations } from "./support/tiempo";

// Domain errors of the lifecycle (T-04). A client sees the code and the message, never Postgres text.
const DOMAIN = {
  notFound: { code: "RS008", message: "Reserva no encontrada" },
  expired: { code: "RS009", message: "La reserva ha caducado" },
  notPending: { code: "RS010", message: "La reserva ya no está pendiente" },
};

// Creates a pending reservation as the owner and returns its id.
async function reserveAs(owner: TestUser, productId: string, quantity: number, key: string): Promise<string> {
  const result = await reserveStock(owner.client, productId, quantity, key);
  if (result.error || !result.data) {
    throw new Error(`reservar en la preparación falló: ${result.error?.message ?? "sin reserva"}`);
  }
  return result.data.id;
}

// One shop with one product of 10 units and one pending reservation of `quantity` units.
async function setUpReservation(quantity: number) {
  const { alice, aliceShopId } = await setUpTwoShops();
  const productId = await insertProduct(alice, aliceShopId, "LC-1", 10);
  const reservationId = await reserveAs(alice, productId, quantity, "pedido-ciclo");
  return { alice, productId, reservationId };
}

describe("confirmar reserva (T-04 · criterios 2 y 5)", () => {
  it("pasa a pedido y descuenta el stock físico y el reservado; el disponible no cambia (control positivo)", async () => {
    const { alice, productId, reservationId } = await setUpReservation(3);
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 3 });

    const result = await confirmReservation(alice.client, reservationId);
    expect(result.error).toBeNull();
    expect(result.data).toMatchObject({ id: reservationId, status: "confirmed" });
    expect(await statusOf(alice, reservationId)).toBe("confirmed");
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 7, stock_reserved: 0 });
  });

  it("confirmar otra vez devuelve la misma reserva y no descuenta de nuevo", async () => {
    const { alice, productId, reservationId } = await setUpReservation(3);
    const first = await confirmReservation(alice.client, reservationId);
    const second = await confirmReservation(alice.client, reservationId);

    expect(first.error).toBeNull();
    expect(second.error).toBeNull();
    expect(second.data?.id).toBe(reservationId);
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 7, stock_reserved: 0 });
  });

  it("una reserva vencida no se confirma: error «La reserva ha caducado» y nada cambia", async () => {
    const { alice, productId, reservationId } = await setUpReservation(3);
    await backdateReservations([reservationId]);

    const result = await confirmReservation(alice.client, reservationId);
    expect(result.error).toEqual(DOMAIN.expired);
    expect(await statusOf(alice, reservationId)).toBe("pending");
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 3 });
  });

  it("una reserva cancelada o caducada no se confirma: error «La reserva ya no está pendiente»", async () => {
    const { alice, productId, reservationId } = await setUpReservation(2);
    expect((await cancelReservation(alice.client, reservationId)).error).toBeNull();

    const afterCancel = await confirmReservation(alice.client, reservationId);
    expect(afterCancel.error).toEqual(DOMAIN.notPending);
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });

    const second = await reserveAs(alice, productId, 2, "pedido-caducado");
    await backdateReservations([second]);
    expect((await releaseExpiredReservations(alice.client)).data).toBe(1);
    const afterExpiry = await confirmReservation(alice.client, second);
    expect(afterExpiry.error).toEqual(DOMAIN.notPending);
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });
  });
});

describe("cancelar reserva (T-04 · criterios 3 y 5)", () => {
  it("pasa a cancelada y devuelve el stock apartado; el físico no cambia y el disponible sube", async () => {
    const { alice, productId, reservationId } = await setUpReservation(3);

    const result = await cancelReservation(alice.client, reservationId);
    expect(result.error).toBeNull();
    expect(result.data).toMatchObject({ id: reservationId, status: "cancelled" });
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });
  });

  it("cancela también una reserva pendiente que ya ha vencido", async () => {
    const { alice, productId, reservationId } = await setUpReservation(3);
    await backdateReservations([reservationId]);

    const result = await cancelReservation(alice.client, reservationId);
    expect(result.error).toBeNull();
    expect(await statusOf(alice, reservationId)).toBe("cancelled");
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });
  });

  it("cancelar otra vez devuelve la misma reserva y no devuelve el stock dos veces", async () => {
    const { alice, productId, reservationId } = await setUpReservation(3);
    const first = await cancelReservation(alice.client, reservationId);
    const second = await cancelReservation(alice.client, reservationId);

    expect(first.error).toBeNull();
    expect(second.error).toBeNull();
    expect(second.data?.id).toBe(reservationId);
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });
  });

  it("una reserva confirmada no se cancela: error «La reserva ya no está pendiente» y el stock no cambia", async () => {
    const { alice, productId, reservationId } = await setUpReservation(2);
    expect((await confirmReservation(alice.client, reservationId)).error).toBeNull();

    const result = await cancelReservation(alice.client, reservationId);
    expect(result.error).toEqual(DOMAIN.notPending);
    expect(await statusOf(alice, reservationId)).toBe("confirmed");
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 8, stock_reserved: 0 });
  });

  it("una reserva caducada no se cancela: «La reserva ya no está pendiente» y el stock no vuelve a devolverse (T-04 ronda 2 · H2)", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "CAD-C", 10);
    const expired = await reserveAs(alice, productId, 1, "cancelar-caducada");
    await reserveAs(alice, productId, 3, "vigente-control");
    await backdateReservations([expired]);
    expect((await releaseExpiredReservations(alice.client)).data).toBe(1);
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 3 });

    const result = await cancelReservation(alice.client, expired);
    expect(result.error).toEqual(DOMAIN.notPending);
    expect(await statusOf(alice, expired)).toBe("expired");
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 3 });
  });
});

describe("caducar reservas (T-04 · criterios 4 y 5)", () => {
  it("libera solo las vencidas de la tienda; las vigentes y las de otra tienda no se tocan (control positivo y negativo)", async () => {
    const { alice, bob, aliceShopId, bobShopId } = await setUpTwoShops();
    const aliceProduct = await insertProduct(alice, aliceShopId, "EXP-A", 10);
    const bobProduct = await insertProduct(bob, bobShopId, "EXP-B", 10);

    const aliceExpired = await reserveAs(alice, aliceProduct, 2, "a-vencida");
    const aliceValid = await reserveAs(alice, aliceProduct, 1, "a-vigente");
    const bobExpired = await reserveAs(bob, bobProduct, 4, "b-vencida");
    await backdateReservations([aliceExpired, bobExpired]);

    const released = await releaseExpiredReservations(alice.client);
    expect(released.error).toBeNull();
    expect(released.data).toBe(1);
    expect(await statusOf(alice, aliceExpired)).toBe("expired");
    expect(await statusOf(alice, aliceValid)).toBe("pending");
    expect(await stockOf(alice, aliceProduct)).toEqual({ stock_on_hand: 10, stock_reserved: 1 });

    // Negative control: the other shop's expired reservation is untouched by Alice's call.
    expect(await statusOf(bob, bobExpired)).toBe("pending");
    expect(await stockOf(bob, bobProduct)).toEqual({ stock_on_hand: 10, stock_reserved: 4 });

    // Positive control: the valid reservation still confirms after the release.
    expect((await confirmReservation(alice.client, aliceValid)).error).toBeNull();

    expect((await releaseExpiredReservations(bob.client)).data).toBe(1);
    expect(await stockOf(bob, bobProduct)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });
  });

  it("varias vencidas del mismo producto: devuelve cuántas son y libera la suma de su stock (T-04 ronda 2 · H1)", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "EXP-SUM", 10);
    const first = await reserveAs(alice, productId, 2, "suma-1");
    const second = await reserveAs(alice, productId, 3, "suma-2");
    const valid = await reserveAs(alice, productId, 1, "suma-vigente");
    await backdateReservations([first, second]);
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 6 });

    const released = await releaseExpiredReservations(alice.client);
    expect(released.error).toBeNull();
    expect(released.data).toBe(2);
    expect(await statusOf(alice, first)).toBe("expired");
    expect(await statusOf(alice, second)).toBe("expired");
    expect(await statusOf(alice, valid)).toBe("pending");
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 1 });
  });

  it("liberar otra vez no libera nada más", async () => {
    const { alice, productId, reservationId } = await setUpReservation(3);
    await backdateReservations([reservationId]);

    expect((await releaseExpiredReservations(alice.client)).data).toBe(1);
    expect((await releaseExpiredReservations(alice.client)).data).toBe(0);
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });
  });
});

describe("aislamiento y permisos (T-04 · criterio 7)", () => {
  it("confirmar o cancelar una reserva de otra tienda da el mismo error que una inexistente y no la toca", async () => {
    const { alice, bob, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "LC-AJENO", 10);
    const reservationId = await reserveAs(alice, productId, 2, "reserva-ajena");

    const foreignConfirm = await confirmReservation(bob.client, reservationId);
    const foreignCancel = await cancelReservation(bob.client, reservationId);
    const missingConfirm = await confirmReservation(bob.client, randomUUID());

    expect(foreignConfirm.error).toEqual(DOMAIN.notFound);
    expect(foreignCancel.error).toEqual(DOMAIN.notFound);
    expect(missingConfirm.error).toEqual(DOMAIN.notFound);
    expect(await statusOf(alice, reservationId)).toBe("pending");
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 2 });
  });

  it("sin sesión, confirmar, cancelar y caducar dan 42501 y no cambian nada", async () => {
    const { alice, productId, reservationId } = await setUpReservation(2);
    const anon = createAnonClient();

    expect((await confirmReservation(anon, reservationId)).error?.code).toBe("42501");
    expect((await cancelReservation(anon, reservationId)).error?.code).toBe("42501");
    expect((await releaseExpiredReservations(anon)).error?.code).toBe("42501");
    expect(await statusOf(alice, reservationId)).toBe("pending");
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 2 });
  });

  it("un usuario sin tienda no puede confirmar, cancelar ni caducar (42501)", async () => {
    const { reservationId } = await setUpReservation(2);
    const stranger = await signUpUser();

    expect((await confirmReservation(stranger.client, reservationId)).error?.code).toBe("42501");
    expect((await cancelReservation(stranger.client, reservationId)).error?.code).toBe("42501");
    expect((await releaseExpiredReservations(stranger.client)).error?.code).toBe("42501");
  });
});

// R1 for the lifecycle: simultaneous calls on the same reservation. Run three times in a row (T-04 · criterio 6).
describe("concurrencia del ciclo de reserva (T-04 · criterio 6, R1)", () => {
  it("5 confirmaciones a la vez descuentan el stock una sola vez y todas devuelven la misma reserva", async () => {
    const { alice, productId, reservationId } = await setUpReservation(2);

    const results = await Promise.all(Array.from({ length: 5 }, () => confirmReservation(alice.client, reservationId)));

    for (const result of results) {
      expect(result.error).toBeNull();
    }
    expect(new Set(results.map((result) => result.data?.id))).toEqual(new Set([reservationId]));
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 8, stock_reserved: 0 });
  });

  it("10 reservas con 5 confirmaciones cada una, todas a la vez: cada reserva descuenta una sola vez (T-04 ronda 2 · H3)", async () => {
    const owner = await signUpUser();
    const shopId = await createShopFor(owner, "Carrera de confirmaciones");
    const productId = await insertProduct(owner, shopId, "RACE-1", 100);
    const reservationIds: string[] = [];
    for (let index = 0; index < 10; index += 1) {
      reservationIds.push(await reserveAs(owner, productId, 2, `carrera-${index}`));
    }

    // 50 requests at once: the same reservation is confirmed by five callers, ten times over.
    const calls = reservationIds.flatMap((id) => Array.from({ length: 5 }, () => confirmReservation(owner.client, id)));
    const results = await Promise.all(calls);

    expect(results.filter((result) => result.error !== null)).toEqual([]);
    expect(await stockOf(owner, productId)).toEqual({ stock_on_hand: 80, stock_reserved: 0 });
    for (const id of reservationIds) {
      expect(await statusOf(owner, id)).toBe("confirmed");
    }
  });

  // One round of the race: its own user and shop, so rounds share no data (TST-04).
  // 20 releases start together over 40 expired reservations of 4 products, plus one valid control reservation.
  async function raceConcurrentReleases(round: number): Promise<void> {
    const owner = await signUpUser();
    const shopId = await createShopFor(owner, `Liberaciones ronda ${round}`);
    const products = await Promise.all(
      ["A", "B", "C", "D"].map((letter) => insertProduct(owner, shopId, `RACE-${round}-${letter}`, 100)),
    );
    const [productA, productB, productC, productD] = products;
    const expiredIds = (
      await Promise.all(
        products.flatMap((productId) =>
          Array.from({ length: 10 }, (_, index) => reserveAs(owner, productId, 1, `rel-${round}-${productId}-${index}`)),
        ),
      )
    );
    const validId = await reserveAs(owner, productA, 3, `rel-${round}-vigente`);
    await backdateReservations(expiredIds);

    const results = await Promise.all(Array.from({ length: 20 }, () => releaseExpiredReservations(owner.client)));

    expect(results.filter((result) => result.error !== null)).toEqual([]);
    const totals = results.map((result) => result.data ?? 0);
    expect(totals.reduce((sum, count) => sum + count, 0)).toBe(expiredIds.length);
    expect(await stockOf(owner, productA)).toEqual({ stock_on_hand: 100, stock_reserved: 3 });
    expect(await stockOf(owner, productB)).toEqual({ stock_on_hand: 100, stock_reserved: 0 });
    expect(await stockOf(owner, productC)).toEqual({ stock_on_hand: 100, stock_reserved: 0 });
    expect(await stockOf(owner, productD)).toEqual({ stock_on_hand: 100, stock_reserved: 0 });
    expect(await statusOf(owner, validId)).toBe("pending");
  }

  it("liberaciones de caducadas a la vez (criterio 6b pide 5; aquí 20 llamadas sobre 40 vencidas en 4 productos, repetidas en 8 rondas para buscar el interbloqueo 40P01): ninguna falla, la suma es el número de vencidas y el stock se libera una vez", async () => {
    const RACE_ROUNDS = 8;
    for (let round = 0; round < RACE_ROUNDS; round += 1) {
      await raceConcurrentReleases(round);
    }
    // The rounds take longer than the default 10 s; the limit is set here, not on the suite.
  }, 60_000);

  it("confirmar y cancelar a la vez: exactamente un ganador y el stock coherente con él", async () => {
    const { alice, productId, reservationId } = await setUpReservation(2);

    const [confirm, cancel] = await Promise.all([
      confirmReservation(alice.client, reservationId),
      cancelReservation(alice.client, reservationId),
    ]);

    const outcomes = [confirm, cancel];
    const winners = outcomes.filter((result) => result.error === null);
    const losers = outcomes.filter((result) => result.error !== null);
    expect(winners).toHaveLength(1);
    expect(losers).toEqual([{ data: null, error: DOMAIN.notPending }]);

    const status = await statusOf(alice, reservationId);
    const stock = await stockOf(alice, productId);
    expect(status).toBe(winners[0]?.data?.status);
    expect(stock.stock_reserved).toBe(0);
    expect(stock.stock_reserved).toBeLessThanOrEqual(stock.stock_on_hand);
    expect(stock.stock_on_hand).toBe(status === "confirmed" ? 8 : 10);
  });
});
