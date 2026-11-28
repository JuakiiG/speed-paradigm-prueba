import { describe, expect, it } from "vitest";
import { setUpTwoShops } from "./support/fixtures";

// Business rules enforced by the database itself, not only by the app (DAT-05).
describe("restricciones de productos en la base (T-02 · criterio 5)", () => {
  it("acepta los valores en el límite: reservado igual al físico, precio 0, umbral 0", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();

    const inserted = await alice.client
      .from("products")
      .insert({
        shop_id: aliceShopId,
        name: "Límite",
        sku: "LIM-1",
        price_cents: 0,
        stock_on_hand: 5,
        stock_reserved: 5,
        low_stock_threshold: 0,
      })
      .select("id");
    expect(inserted.error).toBeNull();
    expect(inserted.data).toHaveLength(1);
  });

  const invalidRows = [
    { label: "stock físico negativo", row: { stock_on_hand: -1 } },
    { label: "stock reservado negativo", row: { stock_reserved: -1 } },
    { label: "reservado mayor que el físico", row: { stock_on_hand: 5, stock_reserved: 6 } },
    { label: "precio negativo", row: { price_cents: -1 } },
    { label: "precio con decimales", row: { price_cents: 10.5 } },
    { label: "umbral de stock bajo negativo", row: { low_stock_threshold: -1 } },
  ];

  it.each(invalidRows)("rechaza un insert con $label", async ({ row }) => {
    const { alice, aliceShopId } = await setUpTwoShops();

    const result = await alice.client.from("products").insert({
      shop_id: aliceShopId,
      name: "Inválido",
      sku: "BAD-1",
      price_cents: 100,
      stock_on_hand: 10,
      stock_reserved: 0,
      low_stock_threshold: 2,
      ...row,
    });
    expect(result.error).not.toBeNull();
  });

  it("rechaza un update directo que deja el stock físico en negativo", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const created = await alice.client
      .from("products")
      .insert({ shop_id: aliceShopId, name: "Ok", sku: "UPD-1", price_cents: 100, stock_on_hand: 10 })
      .select("id")
      .single();
    expect(created.error).toBeNull();

    const result = await alice.client
      .from("products")
      .update({ stock_on_hand: -1 })
      .eq("id", created.data?.id);
    expect(result.error).not.toBeNull();
  });

  it("rechaza un update directo que deja el reservado por encima del físico", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const created = await alice.client
      .from("products")
      .insert({ shop_id: aliceShopId, name: "Ok", sku: "UPD-2", price_cents: 100, stock_on_hand: 10 })
      .select("id")
      .single();
    expect(created.error).toBeNull();

    const result = await alice.client
      .from("products")
      .update({ stock_reserved: 11 })
      .eq("id", created.data?.id);
    expect(result.error).not.toBeNull();
  });

  it("rechaza un SKU repetido dentro de la misma tienda", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const product = { shop_id: aliceShopId, name: "Camiseta", sku: "REP-1", price_cents: 100, stock_on_hand: 1 };

    const first = await alice.client.from("products").insert(product);
    expect(first.error).toBeNull();

    const second = await alice.client.from("products").insert(product);
    expect(second.error).not.toBeNull();
  });

  it("acepta el mismo SKU en otra tienda (control positivo)", async () => {
    const { alice, bob, aliceShopId, bobShopId } = await setUpTwoShops();

    const inAlice = await alice.client
      .from("products")
      .insert({ shop_id: aliceShopId, name: "Camiseta", sku: "SAME-1", price_cents: 100, stock_on_hand: 1 });
    expect(inAlice.error).toBeNull();

    const inBob = await bob.client
      .from("products")
      .insert({ shop_id: bobShopId, name: "Camiseta", sku: "SAME-1", price_cents: 100, stock_on_hand: 1 });
    expect(inBob.error).toBeNull();
  });

  // Decision (orchestrator, round 2): a SKU is unique per shop ignoring case, and it is stored
  // without leading or trailing whitespace, so the normalised form is what the base compares.
  it("rechaza el mismo SKU en otra capitalización dentro de la misma tienda", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();

    const first = await alice.client
      .from("products")
      .insert({ shop_id: aliceShopId, name: "Camiseta", sku: "DUP-1", price_cents: 100, stock_on_hand: 1 });
    expect(first.error).toBeNull();

    const sameLowercase = await alice.client
      .from("products")
      .insert({ shop_id: aliceShopId, name: "Camiseta", sku: "dup-1", price_cents: 100, stock_on_hand: 1 });
    expect(sameLowercase.error).not.toBeNull();
  });

  it("rechaza un SKU con espacios en los extremos o formado solo por espacios en blanco", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();

    const invalidSkus = ["dup-1 ", " dup-1", "\tdup-1", "dup-1　", " ", "   "];
    for (const sku of invalidSkus) {
      const result = await alice.client
        .from("products")
        .insert({ shop_id: aliceShopId, name: "Camiseta", sku, price_cents: 100, stock_on_hand: 1 });
      expect(result.error).not.toBeNull();
    }

    // Control: a clean SKU with an inner space is accepted in the same shop.
    const valid = await alice.client
      .from("products")
      .insert({ shop_id: aliceShopId, name: "Camiseta", sku: "Ab 12", price_cents: 100, stock_on_hand: 1 })
      .select("sku");
    expect(valid.error).toBeNull();
    expect(valid.data).toEqual([{ sku: "Ab 12" }]);
  });
});
