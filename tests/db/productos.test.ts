import { describe, expect, it } from "vitest";
import {
  createProductFromForm,
  getProduct,
  listProducts,
  updateProductFromForm,
} from "../../src/lib/data/products";
import { createAnonClient, insertProduct, setUpTwoShops, signUpUser } from "./support/fixtures";
import { reserveStock } from "./support/reserve";

// T-06 criterion 5 (R3, SEG-02): the data functions take the client, so each test runs with a real user:
// no session, a user of another shop, and the owner (positive control). Every negative has its positive next to it.
const SIGN_IN = "Inicia sesión para continuar";
const NOT_FOUND = "Producto no encontrado";
const DUPLICATE_SKU = "Ya existe un producto con ese SKU";
const RESERVED = "No puedes bajar el stock físico por debajo de las unidades reservadas";

const VALUES = { name: "Café molido", sku: "CAF-500", price: "12,50", stock: "10", threshold: "2" };

describe("capa de datos de productos (T-06 · criterio 5)", () => {
  it("without a session: nothing is read and nothing is written", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const control = await createProductFromForm(alice.client, VALUES);
    expect(control.ok).toBe(true);
    const productId = control.ok ? control.value : "";
    const anon = createAnonClient();

    expect(await listProducts(anon)).toEqual({ ok: false, message: SIGN_IN });
    expect(await getProduct(anon, productId)).toEqual({ ok: false, message: SIGN_IN });
    expect(await createProductFromForm(anon, { ...VALUES, sku: "ANON-1" })).toMatchObject({ ok: false, message: SIGN_IN });
    expect(await updateProductFromForm(anon, productId, { ...VALUES, name: "Intruso" })).toMatchObject({
      ok: false,
      message: SIGN_IN,
    });

    const after = await listProducts(alice.client);
    expect(after.ok && after.value.map((p) => p.sku)).toEqual(["CAF-500"]);
    expect(aliceShopId).toBeTruthy();
  });

  it("the owner creates, reads and adjusts a product (positive control) with the minimal DTO", async () => {
    const { alice } = await setUpTwoShops();

    const created = await createProductFromForm(alice.client, VALUES);
    expect(created.ok).toBe(true);
    const productId = created.ok ? created.value : "";

    expect(await listProducts(alice.client)).toEqual({
      ok: true,
      value: [
        {
          id: productId,
          name: "Café molido",
          sku: "CAF-500",
          priceCents: 1250,
          stockOnHand: 10,
          stockReserved: 0,
          lowStockThreshold: 2,
        },
      ],
    });

    expect(await updateProductFromForm(alice.client, productId, { ...VALUES, price: "13", stock: "8" })).toEqual({
      ok: true,
      value: null,
    });
    expect(await getProduct(alice.client, productId)).toEqual({
      ok: true,
      value: {
        id: productId,
        name: "Café molido",
        sku: "CAF-500",
        priceCents: 1300,
        stockOnHand: 8,
        stockReserved: 0,
        lowStockThreshold: 2,
      },
    });
  });

  it("another shop never sees, creates into or adjusts a product that is not its own", async () => {
    const { alice, bob, aliceShopId } = await setUpTwoShops();
    const aliceProductId = await insertProduct(alice, aliceShopId, "A-001");

    expect(await listProducts(bob.client)).toEqual({ ok: true, value: [] });
    expect(await getProduct(bob.client, aliceProductId)).toEqual({ ok: true, value: null });

    const intrusion = await updateProductFromForm(bob.client, aliceProductId, { ...VALUES, name: "Intruso", sku: "A-001" });
    expect(intrusion).toEqual({ ok: false, fieldErrors: {}, message: NOT_FOUND });

    const aliceList = await listProducts(alice.client);
    expect(aliceList.ok && aliceList.value.map((p) => p.name)).toEqual(["Producto A-001"]);

    expect((await createProductFromForm(bob.client, { ...VALUES, sku: "B-100" })).ok).toBe(true);
    const aliceAfter = await listProducts(alice.client);
    expect(aliceAfter.ok && aliceAfter.value.map((p) => p.sku)).toEqual(["A-001"]);
    const bobAfter = await listProducts(bob.client);
    expect(bobAfter.ok && bobAfter.value.map((p) => p.sku)).toEqual(["B-100"]);
  });

  it("a user without shop cannot create a product: the form asks for a shop first", async () => {
    const loner = await signUpUser();

    expect(await createProductFromForm(loner.client, VALUES)).toEqual({
      ok: false,
      fieldErrors: {},
      message: "Crea tu tienda antes de añadir productos",
    });
  });
});

describe("validación en la capa de datos (T-06 · criterio 2, SEG-03)", () => {
  it("writes nothing when a field is wrong, and names the field", async () => {
    const { alice } = await setUpTwoShops();

    const outcome = await createProductFromForm(alice.client, { ...VALUES, price: "-1", sku: "NO-SE-GUARDA" });
    expect(outcome).toEqual({
      ok: false,
      fieldErrors: { price: "Escribe un precio válido, por ejemplo 12,50 (hasta 9.999.999,99 €)" },
    });

    const list = await listProducts(alice.client);
    expect(list.ok && list.value).toEqual([]);
  });

  it("refuses a SKU repeated in the same shop, also in another letter case", async () => {
    const { alice } = await setUpTwoShops();
    expect((await createProductFromForm(alice.client, VALUES)).ok).toBe(true);

    expect(await createProductFromForm(alice.client, VALUES)).toMatchObject({ ok: false, message: DUPLICATE_SKU });
    expect(await createProductFromForm(alice.client, { ...VALUES, sku: "caf-500" })).toMatchObject({
      ok: false,
      message: DUPLICATE_SKU,
    });
  });

  it("refuses to rename a product to a SKU that another product of the shop already has", async () => {
    const { alice } = await setUpTwoShops();
    expect((await createProductFromForm(alice.client, VALUES)).ok).toBe(true);
    const second = await createProductFromForm(alice.client, { ...VALUES, sku: "OTRO-1" });

    const renamed = await updateProductFromForm(alice.client, second.ok ? second.value : "", {
      ...VALUES,
      sku: "caf-500",
    });
    expect(renamed).toMatchObject({ ok: false, message: DUPLICATE_SKU });
  });
});

describe("stock físico frente a reservas (T-06 · criterio 3)", () => {
  it("refuses a physical stock below the reserved units, keeps the product, and accepts exactly the reserved amount", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "R-001", 10);
    const reserved = await reserveStock(alice.client, productId, 6, "t06-reserva-1");
    expect(reserved.error).toBeNull();

    const lower = await updateProductFromForm(alice.client, productId, { ...VALUES, sku: "R-001", stock: "5" });
    expect(lower).toEqual({ ok: false, fieldErrors: {}, message: RESERVED });
    expect(await getProduct(alice.client, productId)).toMatchObject({ ok: true, value: { stockOnHand: 10, stockReserved: 6 } });

    const equal = await updateProductFromForm(alice.client, productId, { ...VALUES, sku: "R-001", stock: "6" });
    expect(equal).toEqual({ ok: true, value: null });
    expect(await getProduct(alice.client, productId)).toMatchObject({ ok: true, value: { stockOnHand: 6, stockReserved: 6 } });
  });
});
