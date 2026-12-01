import { describe, expect, it } from "vitest";
import { createAnonClient, createShopFor, signUpUser } from "./support/fixtures";

describe("create_shop (T-02 · criterio 2)", () => {
  it("crea la tienda y la pertenencia del usuario en una sola llamada", async () => {
    const owner = await signUpUser();
    const shopId = await createShopFor(owner, "Papelería Norte");

    const shops = await owner.client.from("shops").select("id, name");
    expect(shops.error).toBeNull();
    expect(shops.data).toEqual([{ id: shopId, name: "Papelería Norte" }]);

    const memberships = await owner.client.from("shop_members").select("user_id, shop_id");
    expect(memberships.error).toBeNull();
    expect(memberships.data).toEqual([{ user_id: owner.userId, shop_id: shopId }]);
  });

  it("un segundo create_shop del mismo usuario falla con mensaje de dominio y no crea otra tienda", async () => {
    const owner = await signUpUser();
    await createShopFor(owner, "Primera");

    const second = await owner.client.rpc("create_shop", { shop_name: "Segunda" });
    expect(second.error?.message).toBe("El usuario ya pertenece a una tienda");

    const shops = await owner.client.from("shops").select("id");
    expect(shops.data).toHaveLength(1);
  });

  it("dos create_shop simultáneos del mismo usuario: una tienda y un error de dominio, sin texto de Postgres", async () => {
    // Several rounds with a fresh user each: a race is timing dependent, one round is not enough.
    for (let round = 0; round < 3; round++) {
      const owner = await signUpUser();
      const results = await Promise.all([
        owner.client.rpc("create_shop", { shop_name: "Carrera A" }),
        owner.client.rpc("create_shop", { shop_name: "Carrera B" }),
      ]);

      const successes = results.filter((result) => result.error === null);
      const failures = results.filter((result) => result.error !== null);
      expect(successes).toHaveLength(1);
      expect(failures).toHaveLength(1);
      expect(failures[0]?.error?.message).toBe("El usuario ya pertenece a una tienda");

      const shops = await owner.client.from("shops").select("id");
      expect(shops.data).toHaveLength(1);
    }
  });

  it("sin sesión falla por permiso (42501), no por la lógica de la función", async () => {
    const anonymous = createAnonClient();
    const { error } = await anonymous.rpc("create_shop", { shop_name: "Anónima" });
    expect(error?.code).toBe("42501");
  });

  it("sin sesión no puede llamar a current_shop_id, y el usuario con tienda sí", async () => {
    const owner = await signUpUser();
    const shopId = await createShopFor(owner, "Con tienda");

    const positive = await owner.client.rpc("current_shop_id");
    expect(positive.error).toBeNull();
    expect(positive.data).toBe(shopId);

    const anonymous = createAnonClient();
    const { error } = await anonymous.rpc("current_shop_id");
    expect(error?.code).toBe("42501");
  });

  it("rechaza nombres vacíos, solo espacios, nulos o de más de 120 caracteres, y no deja restos", async () => {
    const owner = await signUpUser();
    const invalidNames: (string | null)[] = ["", "   ", null, "a".repeat(121)];
    for (const invalidName of invalidNames) {
      const { error } = await owner.client.rpc("create_shop", { shop_name: invalidName });
      expect(error).not.toBeNull();
    }

    const memberships = await owner.client.from("shop_members").select("shop_id");
    expect(memberships.data).toEqual([]);

    // Control: after the rejections the same user can still create a valid shop.
    await createShopFor(owner, "Válida");
    const shops = await owner.client.from("shops").select("name");
    expect(shops.data).toEqual([{ name: "Válida" }]);
  });

  it("rechaza nombres formados solo por espacios en blanco no ASCII o de control, y no deja restos", async () => {
    const owner = await signUpUser();
    const whitespaceNames = ["\t", "\n", "\r\n", "　", " ", " \t　 "];
    for (const name of whitespaceNames) {
      const { error } = await owner.client.rpc("create_shop", { shop_name: name });
      expect(error).not.toBeNull();
    }

    const memberships = await owner.client.from("shop_members").select("shop_id");
    expect(memberships.data).toEqual([]);
  });

  it("guarda el nombre recortado, también con espacios no ASCII", async () => {
    const owner = await signUpUser();
    const shopId = await createShopFor(owner, "　Ferretería Sur ");

    const shops = await owner.client.from("shops").select("id, name");
    expect(shops.data).toEqual([{ id: shopId, name: "Ferretería Sur" }]);
  });
});
