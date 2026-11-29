import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PanelState } from "../../src/lib/data/access";

// H3 (TST-01): the page and layout wrappers must obey the access decision. `redirect` is replaced by a double that
// throws a recognisable error, as the real one does; the data functions are replaced by doubles that return a state.
const doubles = vi.hoisted(() => ({
  resolvePanelAccess: vi.fn<(client: unknown) => Promise<PanelState>>(),
  resolveLoginAccess: vi.fn<(client: unknown) => Promise<"panel" | "form">>(),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string): never => {
    throw new Error(`redirect:${url}`);
  },
}));

vi.mock("../../src/lib/data/access", () => ({
  resolvePanelAccess: doubles.resolvePanelAccess,
  resolveLoginAccess: doubles.resolveLoginAccess,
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
});
