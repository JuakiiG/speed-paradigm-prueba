import { describe, expect, it } from "vitest";
import { resolvePanelAccess } from "../../src/lib/data/access";
import { createAnonClient, setUpTwoShops } from "./support/fixtures";

// H3 (TST-01): when the shop cannot be read, the panel must not show the creation form or any shop.
describe("panel access when the shop cannot be read (T-05 criterion 3)", () => {
  it("answers unavailable with the read error message, never create-shop or panel", async () => {
    const { alice } = await setUpTwoShops();

    const state = await resolvePanelAccess(alice.client, async () => ({
      ok: false,
      message: "No se pudo leer tu tienda. Inténtalo de nuevo",
    }));

    expect(state).toEqual({
      destination: "unavailable",
      message: "No se pudo leer tu tienda. Inténtalo de nuevo",
    });
  });

  it("keeps the signed-out check first: no session means login, whatever the reader does", async () => {
    const state = await resolvePanelAccess(createAnonClient(), async () => ({
      ok: false,
      message: "no debería llegar aquí",
    }));

    expect(state).toEqual({ destination: "login" });
  });
});
