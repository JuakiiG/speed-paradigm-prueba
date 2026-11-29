import { describe, expect, it } from "vitest";
import { createShop, getSession, getShop } from "../../src/lib/data/session";
import { createAnonClient, setUpTwoShops, signUpUser } from "./support/fixtures";

// T-05 criterion 7: the data layer returns minimal DTOs, nothing without a session,
// and each user only ever receives their own shop (two users, two shops).
describe("data layer: session and shop (T-05)", () => {
  it("without a session there is no user, no shop and no data", async () => {
    const anon = createAnonClient();

    expect(await getSession(anon)).toBeNull();
    expect(await getShop(anon)).toEqual({ ok: true, value: null });
  });

  it("returns only the user id as the session DTO", async () => {
    const { alice } = await setUpTwoShops();

    expect(await getSession(alice.client)).toEqual({ userId: alice.userId });
  });

  it("gives each user their own shop (positive control) and never the other one", async () => {
    const { alice, bob, aliceShopId, bobShopId } = await setUpTwoShops();

    const aliceShop = await getShop(alice.client);
    const bobShop = await getShop(bob.client);

    expect(aliceShop).toEqual({ ok: true, value: { id: aliceShopId, name: "Tienda de Alicia" } });
    expect(bobShop).toEqual({ ok: true, value: { id: bobShopId, name: "Tienda de Bob" } });
  });

  it("refuses to create a shop without a session, with the sign-in message", async () => {
    const result = await createShop(createAnonClient(), "Tienda sin sesión");

    expect(result).toEqual({ ok: false, message: "Inicia sesión para continuar" });
  });

  it("creates a shop for a user without one, and the user then sees it", async () => {
    const user = await signUpUser();

    const created = await createShop(user.client, "Tienda nueva");

    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }
    expect(await getShop(user.client)).toEqual({ ok: true, value: { id: created.value, name: "Tienda nueva" } });
  });

  it("refuses a second shop for the same user and keeps the first one", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();

    const second = await createShop(alice.client, "Segunda tienda");

    expect(second).toEqual({ ok: false, message: "Ya perteneces a una tienda" });
    expect(await getShop(alice.client)).toEqual({
      ok: true,
      value: { id: aliceShopId, name: "Tienda de Alicia" },
    });
  });
});
