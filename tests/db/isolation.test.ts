import { describe, expect, it } from "vitest";
import { createAnonClient, insertProduct, setUpTwoShops, signUpUser } from "./support/fixtures";

// R3: two users, two shops. Every negative check has a positive control next to it.
describe("aislamiento entre tiendas (T-02 · criterio 4, R3)", () => {
  it("cada usuario ve su tienda y su pertenencia (control positivo)", async () => {
    const { alice, bob, aliceShopId, bobShopId } = await setUpTwoShops();

    const aliceShops = await alice.client.from("shops").select("id");
    expect(aliceShops.error).toBeNull();
    expect(aliceShops.data).toEqual([{ id: aliceShopId }]);

    const bobShops = await bob.client.from("shops").select("id");
    expect(bobShops.error).toBeNull();
    expect(bobShops.data).toEqual([{ id: bobShopId }]);
  });

  it("no ve la tienda ni las pertenencias de otro usuario", async () => {
    const { alice, aliceShopId, bobShopId } = await setUpTwoShops();

    const foreignShop = await alice.client.from("shops").select("id").eq("id", bobShopId);
    expect(foreignShop.error).toBeNull();
    expect(foreignShop.data).toEqual([]);

    const memberships = await alice.client.from("shop_members").select("user_id, shop_id");
    expect(memberships.error).toBeNull();
    expect(memberships.data).toEqual([{ user_id: alice.userId, shop_id: aliceShopId }]);
  });

  it("cada usuario crea, lee y actualiza sus productos (control positivo)", async () => {
    const { alice, bob, aliceShopId, bobShopId } = await setUpTwoShops();
    const aliceProductId = await insertProduct(alice, aliceShopId, "A-001");
    const bobProductId = await insertProduct(bob, bobShopId, "B-001");

    const alicePage = await alice.client.from("products").select("id, sku");
    expect(alicePage.error).toBeNull();
    expect(alicePage.data).toEqual([{ id: aliceProductId, sku: "A-001" }]);

    const bobPage = await bob.client.from("products").select("id, sku");
    expect(bobPage.data).toEqual([{ id: bobProductId, sku: "B-001" }]);

    const renamed = await alice.client
      .from("products")
      .update({ name: "Renombrado" })
      .eq("id", aliceProductId)
      .select("id, name");
    expect(renamed.error).toBeNull();
    expect(renamed.data).toEqual([{ id: aliceProductId, name: "Renombrado" }]);
  });

  it("no actualiza ni borra productos de otra tienda: 0 filas y sin cambios", async () => {
    const { alice, bob, bobShopId } = await setUpTwoShops();
    const bobProductId = await insertProduct(bob, bobShopId, "B-001");

    const updated = await alice.client
      .from("products")
      .update({ name: "Intruso" })
      .eq("id", bobProductId)
      .select("id");
    expect(updated.error).toBeNull();
    expect(updated.data).toEqual([]);

    const deleted = await alice.client.from("products").delete().eq("id", bobProductId).select("id");
    expect(deleted.error).toBeNull();
    expect(deleted.data).toEqual([]);

    const bobView = await bob.client.from("products").select("name");
    expect(bobView.data).toEqual([{ name: "Producto B-001" }]);
  });

  it("no inserta productos en la tienda de otro usuario", async () => {
    const { alice, bob, bobShopId } = await setUpTwoShops();
    await insertProduct(bob, bobShopId, "B-001");

    const intrusion = await alice.client.from("products").insert({
      shop_id: bobShopId,
      name: "Intruso",
      sku: "X-1",
      price_cents: 100,
      stock_on_hand: 1,
    });
    expect(intrusion.error).not.toBeNull();

    const bobView = await bob.client.from("products").select("sku");
    expect(bobView.data).toEqual([{ sku: "B-001" }]);
  });

  it("no mueve un producto propio a la tienda de otro usuario", async () => {
    const { alice, aliceShopId, bobShopId } = await setUpTwoShops();
    const productId = await insertProduct(alice, aliceShopId, "A-001");

    const moved = await alice.client.from("products").update({ shop_id: bobShopId }).eq("id", productId);
    expect(moved.error).not.toBeNull();

    const stillMine = await alice.client.from("products").select("shop_id").eq("id", productId);
    expect(stillMine.data).toEqual([{ shop_id: aliceShopId }]);
  });

  it("no permite entrar en una tienda ajena insertando la pertenencia directamente", async () => {
    const { bobShopId } = await setUpTwoShops();
    const carol = await signUpUser();

    const selfJoin = await carol.client
      .from("shop_members")
      .insert({ user_id: carol.userId, shop_id: bobShopId });
    expect(selfJoin.error).not.toBeNull();

    const shops = await carol.client.from("shops").select("id");
    expect(shops.data).toEqual([]);
  });

  it("sin sesión no ve tiendas ni productos y no puede insertar (control: el dueño sí ve su producto)", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    await insertProduct(alice, aliceShopId, "A-001");

    const control = await alice.client.from("products").select("id");
    expect(control.data).toHaveLength(1);

    const anonymous = createAnonClient();
    const shops = await anonymous.from("shops").select("id");
    expect(shops.data).toEqual([]);
    const products = await anonymous.from("products").select("id");
    expect(products.data).toEqual([]);

    const write = await anonymous.from("products").insert({
      shop_id: aliceShopId,
      name: "Anónimo",
      sku: "ANON-1",
      price_cents: 100,
      stock_on_hand: 1,
    });
    expect(write.error).not.toBeNull();
  });
});
