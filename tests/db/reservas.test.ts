import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { Json } from "../../src/lib/supabase/database.types";
import { createShopFor, insertProduct, setUpTwoShops, signUpUser, type TestUser } from "./support/fixtures";
import { postReserve, reserveBody, type ReserveOutcome } from "./support/reserve";

// Domain errors of reserve_stock (fixed in its migrations). A client sees the code and the message,
// never Postgres text: a failing test here means the function leaked something it should not.
const DOMAIN = {
  quantity: { code: "RS001", message: "La cantidad debe ser un número entero entre 1 y 10.000" },
  key: { code: "RS002", message: "La clave de idempotencia debe tener entre 1 y 100 caracteres y no ser solo espacios" },
  stock: { code: "RS003", message: "Stock insuficiente" },
  product: { code: "RS004", message: "Producto no encontrado" },
  reusedKey: { code: "RS005", message: "La clave de idempotencia ya se usó con otros datos" },
  reservedProduct: { code: "RS006", message: "El producto tiene reservas y no se puede borrar" },
};

// Reserves as the user over HTTP, or without a session when `caller` is null. The three arguments are
// JSON values, so any value a client can send reaches the function (ronda 2, H1 and H4).
async function reserve(caller: TestUser | null, productId: Json, quantity: Json, key: Json): Promise<ReserveOutcome> {
  return postReserve(caller ? caller.accessToken : null, reserveBody(productId, quantity, key));
}

// Reads the owner's view of the product stock. A missing row is a failed setup, not a stock value.
async function stockOf(user: TestUser, productId: string) {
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

async function reservationsOf(user: TestUser, productId: string): Promise<{ id: string }[]> {
  const { data, error } = await user.client.from("reservations").select("id").eq("product_id", productId);
  expect(error).toBeNull();
  return data ?? [];
}

describe("reserve_stock: reserva atómica (T-03 · criterios 2 y 3, R1)", () => {
  it("aparta el stock y crea una reserva pendiente con caducidad (control positivo)", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "RES-1", 10);

    const result = await reserve(alice, productId, 3, "pedido-1");
    expect(result.error).toBeNull();
    expect(result.data).toMatchObject({ quantity: 3, status: "pending" });

    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 3 });
    expect(await reservationsOf(alice, productId)).toHaveLength(1);
  });

  it("10 reservas simultáneas de 1 unidad sobre 5 disponibles: exactamente 5 aceptadas, 5 rechazadas", async () => {
    const owner = await signUpUser();
    const shopId = await createShopFor(owner, "Concurrencia");
    const productId = await insertProduct(owner, shopId, "CON-1", 5);

    // Ten independent HTTP requests, fired at the same time.
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, index) => reserve(owner, productId, 1, `con-${index}`)),
    );

    const accepted = results.filter((result) => result.error === null);
    const rejected = results.filter((result) => result.error !== null);
    expect(accepted).toHaveLength(5);
    expect(rejected).toHaveLength(5);
    for (const result of rejected) {
      expect(result.error).toEqual(DOMAIN.stock);
    }

    expect(await stockOf(owner, productId)).toEqual({ stock_on_hand: 5, stock_reserved: 5 });
    expect(await reservationsOf(owner, productId)).toHaveLength(5);
  });

  it("reservas grandes simultáneas: nunca se supera el disponible (4 × 3 sobre 10 → 3 aceptadas)", async () => {
    const owner = await signUpUser();
    const shopId = await createShopFor(owner, "Cantidades");
    const productId = await insertProduct(owner, shopId, "BIG-1", 10);

    const results = await Promise.all(
      Array.from({ length: 4 }, (_, index) => reserve(owner, productId, 3, `big-${index}`)),
    );

    expect(results.filter((result) => result.error === null)).toHaveLength(3);
    const stock = await stockOf(owner, productId);
    expect(stock).toEqual({ stock_on_hand: 10, stock_reserved: 9 });
    expect(stock.stock_on_hand - stock.stock_reserved).toBeGreaterThanOrEqual(0);
  });

  it("sin stock suficiente la reserva se rechaza con el error de dominio y no deja reserva", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "NO-1", 2);

    const result = await reserve(alice, productId, 3, "demasiado");
    expect(result.error).toEqual(DOMAIN.stock);
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 2, stock_reserved: 0 });
    expect(await reservationsOf(alice, productId)).toEqual([]);

    // Control: the same product still accepts what does fit.
    const fits = await reserve(alice, productId, 2, "encaja");
    expect(fits.error).toBeNull();
  });
});

describe("reserve_stock: idempotencia (T-03 · criterio 4, R2)", () => {
  it("la misma clave en serie devuelve la misma reserva y descuenta una sola vez", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "SER-1", 10);

    const first = await reserve(alice, productId, 2, "doble-clic");
    const second = await reserve(alice, productId, 2, "doble-clic");

    expect(first.error).toBeNull();
    expect(second.error).toBeNull();
    expect(second.data?.id).toBe(first.data?.id);
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 2 });
    expect(await reservationsOf(alice, productId)).toHaveLength(1);
  });

  it("la misma clave en paralelo (5 peticiones a la vez) crea una reserva y descuenta una vez", async () => {
    const owner = await signUpUser();
    const shopId = await createShopFor(owner, "Paralelo");
    const productId = await insertProduct(owner, shopId, "PAR-1", 10);

    const results = await Promise.all(Array.from({ length: 5 }, () => reserve(owner, productId, 2, "mismo-pedido")));

    for (const result of results) {
      expect(result.error).toBeNull();
    }
    const ids = new Set(results.map((result) => result.data?.id));
    expect(ids.size).toBe(1);

    expect(await stockOf(owner, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 2 });
    expect(await reservationsOf(owner, productId)).toHaveLength(1);
  });

  it("la misma clave con espacios alrededor es la misma clave", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "TRIM-1", 10);

    const first = await reserve(alice, productId, 1, "clave-x");
    const second = await reserve(alice, productId, 1, "  clave-x\t");
    expect(second.error).toBeNull();
    expect(second.data?.id).toBe(first.data?.id);
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 1 });
  });

  it("la misma clave con otra cantidad o con otro producto se rechaza y no mueve el stock", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "USED-1", 10);
    const otherProductId = await insertProduct(alice, aliceShopId, "USED-2", 10);

    expect((await reserve(alice, productId, 2, "reutilizada")).error).toBeNull();

    const otherQuantity = await reserve(alice, productId, 3, "reutilizada");
    expect(otherQuantity.error).toEqual(DOMAIN.reusedKey);

    const otherProduct = await reserve(alice, otherProductId, 2, "reutilizada");
    expect(otherProduct.error).toEqual(DOMAIN.reusedKey);

    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 2 });
    expect(await stockOf(alice, otherProductId)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });
  });

  it("la misma clave en otra tienda es otra reserva (control positivo)", async () => {
    const { alice, bob, aliceShopId, bobShopId } = await setUpTwoShops();
    const aliceProduct = await insertProduct(alice, aliceShopId, "KEY-A", 10);
    const bobProduct = await insertProduct(bob, bobShopId, "KEY-B", 10);

    const inAlice = await reserve(alice, aliceProduct, 1, "comun");
    const inBob = await reserve(bob, bobProduct, 1, "comun");
    expect(inAlice.error).toBeNull();
    expect(inBob.error).toBeNull();
    expect(inBob.data?.id).not.toBe(inAlice.data?.id);
  });
});

describe("reserve_stock: aislamiento y permisos (T-03 · criterio 5, R3)", () => {
  it("reservar un producto de otra tienda da el mismo error que un producto que no existe", async () => {
    const { alice, bob, aliceShopId } = await setUpTwoShops();
    const aliceProduct = await insertProduct(alice, aliceShopId, "ISO-1", 10);

    const foreign = await reserve(bob, aliceProduct, 1, "intruso");
    const missing = await reserve(bob, randomUUID(), 1, "intruso-2");

    expect(foreign.error).toEqual(DOMAIN.product);
    expect(missing.error).toEqual(DOMAIN.product);
    expect(await stockOf(alice, aliceProduct)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });
  });

  it("cada usuario ve solo sus reservas (control positivo) y el otro ve 0", async () => {
    const { alice, bob, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "VIS-1", 10);
    expect((await reserve(alice, productId, 1, "visible")).error).toBeNull();

    expect(await reservationsOf(alice, productId)).toHaveLength(1);
    expect(await reservationsOf(bob, productId)).toEqual([]);
  });

  it("ningún cliente escribe reservas directamente: insert, update y delete no cambian nada", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "DIR-1", 10);
    const created = await reserve(alice, productId, 1, "directa");
    expect(created.error).toBeNull();
    const reservationId = typeof created.data?.id === "string" ? created.data.id : "";

    const inserted = await alice.client.from("reservations").insert({
      shop_id: aliceShopId,
      product_id: productId,
      quantity: 1,
      status: "pending",
      idempotency_key: "a-mano",
      expires_at: new Date(Date.now() + 3600_000).toISOString(),
      created_by: alice.userId,
    });
    // Ronda 2: the write privilege is revoked, so the refusal is 42501 (permission), not a silent 0 rows.
    expect(inserted.error?.code).toBe("42501");

    const updated = await alice.client
      .from("reservations")
      .update({ status: "cancelled" })
      .eq("id", reservationId)
      .select("id");
    expect(updated.error?.code).toBe("42501");

    const deleted = await alice.client.from("reservations").delete().eq("id", reservationId).select("id");
    expect(deleted.error?.code).toBe("42501");

    // Control: the reservation made through the function is still there, untouched.
    const [still] = (await alice.client.from("reservations").select("status").eq("id", reservationId)).data ?? [];
    expect(still).toEqual({ status: "pending" });
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 1 });
  });

  it("ningún cliente cambia stock_reserved directamente: el stock solo se mueve con la función", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "BYP-1", 10);

    const bypass = await alice.client.from("products").update({ stock_reserved: 0 }).eq("id", productId);
    expect(bypass.error?.code).toBe("42501");
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });

    // Control: the owner can still change the other product fields.
    const renamed = await alice.client.from("products").update({ name: "Renombrado" }).eq("id", productId).select("id");
    expect(renamed.data).toHaveLength(1);
  });

  it("sin sesión no puede reservar (error de permiso) y no crea nada", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "ANON-1", 10);

    const result = await reserve(null, productId, 1, "anonima");
    expect(result.error?.code).toBe("42501");
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });
  });

  it("un usuario sin tienda no puede reservar (error de permiso)", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "NOSHOP-1", 10);
    const stranger = await signUpUser();

    const result = await reserve(stranger, productId, 1, "sin-tienda");
    expect(result.error?.code).toBe("42501");
  });
});

describe("reserve_stock: entradas inválidas (T-03 · criterios 6 y 7)", () => {
  it.each([0, -1, 1.5, 10001])("rechaza la cantidad %s con el error de dominio y no toca el stock", async (quantity) => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "QTY-1", 10);

    const result = await reserve(alice, productId, quantity, "cantidad-mala");
    expect(result.error).toEqual(DOMAIN.quantity);
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });
  });

  it.each(["", "   ", "\t", "　", "x".repeat(101)])(
    "rechaza la clave %j con el error de dominio y no crea reserva",
    async (key) => {
      const { alice, aliceShopId } = await setUpTwoShops();
      const productId = await insertProduct(alice, aliceShopId, "KEY-1", 10);

      const result = await reserve(alice, productId, 1, key);
      expect(result.error).toEqual(DOMAIN.key);
      expect(await reservationsOf(alice, productId)).toEqual([]);
    },
  );

  it("acepta los límites: cantidad 10.000 y clave de 100 caracteres (control)", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "LIM-1", 10000);

    const result = await reserve(alice, productId, 10000, "k".repeat(100));
    expect(result.error).toBeNull();
    expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10000, stock_reserved: 10000 });
  });
});

// Ronda 2 (Testing H1, H4): any JSON value a client sends must end in a domain error, never in a
// Postgres type error. Each row is a value of the wrong type for that argument.
describe("reserve_stock: tipos inesperados (T-03 ronda 2 · H1, H4, SEG-05)", () => {
  it.each<Json>([true, 123, "no-es-uuid", "00000000-0000-0000-0000-00000000000G", [1], {}, null])(
    "un producto con id %j da el error de producto no encontrado (RS004)",
    async (productId) => {
      const { alice, aliceShopId } = await setUpTwoShops();
      await insertProduct(alice, aliceShopId, "TYPE-P", 10);

      const result = await reserve(alice, productId, 1, "tipo-producto");
      expect(result.error).toEqual(DOMAIN.product);
    },
  );

  it.each<Json>([true, "5", "1e2", [1], {}, null])(
    "una cantidad %j (no número JSON) da el error de cantidad (RS001)",
    async (quantity) => {
      const { alice, aliceShopId } = await setUpTwoShops();
      const productId = await insertProduct(alice, aliceShopId, "TYPE-Q", 10);

      const result = await reserve(alice, productId, quantity, "tipo-cantidad");
      expect(result.error).toEqual(DOMAIN.quantity);
      expect(await stockOf(alice, productId)).toEqual({ stock_on_hand: 10, stock_reserved: 0 });
    },
  );

  it.each<Json>([["a"], 12345, {}, true, null])(
    "una clave %j que no es texto da el error de clave (RS002) y no crea reserva",
    async (key) => {
      const { alice, aliceShopId } = await setUpTwoShops();
      const productId = await insertProduct(alice, aliceShopId, "TYPE-K", 10);

      const result = await reserve(alice, productId, 1, key);
      expect(result.error).toEqual(DOMAIN.key);
      expect(await reservationsOf(alice, productId)).toEqual([]);
    },
  );

  it("control: con los tipos correctos la misma llamada sí reserva", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "TYPE-OK", 10);

    const result = await reserve(alice, productId, 1, "tipo-correcto");
    expect(result.error).toBeNull();
  });
});

// Ronda 2 (Testing H6): a product with reservations keeps its history. The delete fails with a domain
// error, and a product without reservations is still deletable.
describe("borrado de productos con reservas (T-03 ronda 2 · H6)", () => {
  it("un producto con reservas no se borra: error de dominio RS006 y la reserva sigue", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const reserved = await insertProduct(alice, aliceShopId, "DEL-1", 10);
    expect((await reserve(alice, reserved, 2, "antes-de-borrar")).error).toBeNull();

    const blocked = await alice.client.from("products").delete().eq("id", reserved).select("id");
    expect(blocked.error === null ? null : { code: blocked.error.code, message: blocked.error.message }).toEqual(
      DOMAIN.reservedProduct,
    );
    expect(blocked.data).toBeNull();
    expect(await reservationsOf(alice, reserved)).toHaveLength(1);
    expect(await stockOf(alice, reserved)).toEqual({ stock_on_hand: 10, stock_reserved: 2 });
  });

  it("un producto sin reservas sí se borra (control positivo)", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const free = await insertProduct(alice, aliceShopId, "DEL-2", 10);

    const deleted = await alice.client.from("products").delete().eq("id", free).select("id");
    expect(deleted.error).toBeNull();
    expect(deleted.data).toEqual([{ id: free }]);
  });
});

// Ronda 3 (Testing R2-4): deleting a shop with reserved products fails with RS006 through the cascade.
// A client cannot delete a shop at all (shops_delete_denied), so the case is covered here by the denial.
describe("borrado de tiendas (T-03 ronda 3 · R2-4)", () => {
  it("un cliente no borra su tienda aunque tenga reservas: 0 filas y la tienda y la reserva siguen", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "SHOP-1", 10);
    expect((await reserve(alice, productId, 1, "tienda")).error).toBeNull();

    const deleted = await alice.client.from("shops").delete().eq("id", aliceShopId).select("id");
    expect(deleted.error).toBeNull();
    expect(deleted.data).toEqual([]);

    const shops = await alice.client.from("shops").select("id");
    expect(shops.data).toEqual([{ id: aliceShopId }]);
    expect(await reservationsOf(alice, productId)).toHaveLength(1);
  });
});
