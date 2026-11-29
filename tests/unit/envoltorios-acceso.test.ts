import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PanelState } from "../../src/lib/data/access";

// H3 (TST-01): the page and layout wrappers must obey the access decision. `redirect` is replaced by a double that
// throws a recognisable error, as the real one does; the data functions are replaced by doubles that return a state.
const doubles = vi.hoisted(() => ({
  resolvePanelAccess: vi.fn<(client: unknown) => Promise<PanelState>>(),
  resolveLoginAccess: vi.fn<(client: unknown) => Promise<"panel" | "form">>(),
  listProducts: vi.fn<(client: unknown) => Promise<unknown>>(),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string): never => {
    throw new Error(`redirect:${url}`);
  },
  usePathname: () => "/",
}));

vi.mock("../../src/lib/data/access", () => ({
  resolvePanelAccess: doubles.resolvePanelAccess,
  resolveLoginAccess: doubles.resolveLoginAccess,
}));

// T-06 criterion 4: the panel home lists the products under their threshold (the data layer is replaced here).
vi.mock("../../src/lib/data/products", () => ({
  listProducts: doubles.listProducts,
}));

vi.mock("../../src/lib/supabase/server", () => ({
  createReadOnlySupabaseClient: async () => undefined,
  createActionSupabaseClient: async () => undefined,
}));

vi.mock("../../src/app/(panel)/actions", () => ({
  createShopAction: async () => ({}),
  signOut: async () => undefined,
}));

vi.mock("../../src/app/(panel)/create-shop-form", () => ({
  CreateShopForm: () => null,
}));

vi.mock("../../src/app/login/actions", () => ({
  signIn: async () => ({}),
}));

vi.mock("../../src/app/login/login-form", () => ({
  LoginForm: () => null,
}));

import PanelLayout from "../../src/app/(panel)/layout";
import PanelPage from "../../src/app/(panel)/page";
import LoginPage from "../../src/app/login/page";

beforeEach(() => {
  doubles.resolvePanelAccess.mockReset();
  doubles.resolveLoginAccess.mockReset();
  doubles.listProducts.mockReset();
  doubles.listProducts.mockResolvedValue({ ok: true, value: [] });
});

describe("panel layout wrapper (criterion 3)", () => {
  it("redirects a visitor without session to /login", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce({ destination: "login" });

    await expect(PanelLayout({ children: null })).rejects.toThrow("redirect:/login");
  });

  it("renders its children for a signed-in user", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce({ destination: "create-shop" });

    const element = await PanelLayout({ children: "contenido del panel" });

    expect(renderToStaticMarkup(element)).toContain("contenido del panel");
  });
});

describe("panel page wrapper (criterion 3 and 4)", () => {
  it("redirects a visitor without session to /login before rendering anything", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce({ destination: "login" });

    await expect(PanelPage()).rejects.toThrow("redirect:/login");
  });

  it("shows the read error and never the creation form when the shop is unreadable", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce({ destination: "unavailable", message: "Error de lectura" });

    const html = renderToStaticMarkup(await PanelPage());

    expect(html).toContain("Error de lectura");
    expect(html).not.toContain("Crea tu tienda");
  });

  it("shows the creation form for a user without shop", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce({ destination: "create-shop" });

    expect(renderToStaticMarkup(await PanelPage())).toContain("Crea tu tienda");
  });

  it("shows the shop name for a user with shop", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce({
      destination: "panel",
      shop: { id: "t-1", name: "Tienda de prueba" },
    });

    const html = renderToStaticMarkup(await PanelPage());

    expect(html).toContain("Tienda de prueba");
    expect(html).not.toContain("Crea tu tienda");
  });

  it("says that everything is in order when no product is under its threshold (criterion 4)", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce({ destination: "panel", shop: { id: "t-1", name: "Tienda" } });
    doubles.listProducts.mockResolvedValueOnce({
      ok: true,
      value: [{ id: "p-1", name: "Té", sku: "TE-1", priceCents: 300, stockOnHand: 9, stockReserved: 0, lowStockThreshold: 2 }],
    });

    const html = renderToStaticMarkup(await PanelPage());

    expect(html).toContain("Todo en orden");
    expect(html).not.toContain("Té");
  });

  it("lists the products whose available stock is at or under the threshold (criterion 4)", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce({ destination: "panel", shop: { id: "t-1", name: "Tienda" } });
    doubles.listProducts.mockResolvedValueOnce({
      ok: true,
      value: [
        { id: "p-1", name: "Té", sku: "TE-1", priceCents: 300, stockOnHand: 9, stockReserved: 7, lowStockThreshold: 2 },
        { id: "p-2", name: "Café", sku: "CA-1", priceCents: 300, stockOnHand: 9, stockReserved: 0, lowStockThreshold: 2 },
      ],
    });

    const html = renderToStaticMarkup(await PanelPage());

    expect(html).toContain("Té");
    expect(html).not.toContain("Café");
    expect(html).not.toContain("Todo en orden");
  });

  it("shows the read error of the products instead of the all-clear message (criterion 4)", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce({ destination: "panel", shop: { id: "t-1", name: "Tienda" } });
    doubles.listProducts.mockResolvedValueOnce({ ok: false, message: "Error de lectura de productos" });

    const html = renderToStaticMarkup(await PanelPage());

    expect(html).toContain("Error de lectura de productos");
    expect(html).not.toContain("Todo en orden");
  });
});

describe("login page wrapper (criterion 2)", () => {
  it("redirects a signed-in user from /login to the panel", async () => {
    doubles.resolveLoginAccess.mockResolvedValueOnce("panel");

    await expect(LoginPage()).rejects.toThrow("redirect:/");
  });

  it("shows the sign-in form to a visitor without session", async () => {
    doubles.resolveLoginAccess.mockResolvedValueOnce("form");

    expect(renderToStaticMarkup(await LoginPage())).toContain("Entrar");
  });

  it("says what the application is on the sign-in page (criterion 10)", async () => {
    doubles.resolveLoginAccess.mockResolvedValueOnce("form");

    const html = renderToStaticMarkup(await LoginPage());

    expect(html).toContain("Reservas y stock");
    expect(html).toContain("productos, el stock y las reservas de tu tienda");
  });
});
