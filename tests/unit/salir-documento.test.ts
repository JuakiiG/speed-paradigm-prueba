import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// T-06 criterion 12: the Salir control of the panel is a plain form that posts to /salir. It is not a Server Action,
// so the browser replaces the whole document after signing out (no hidden page with shop data stays in the DOM).
vi.mock("next/navigation", () => ({
  redirect: (url: string): never => {
    throw new Error(`redirect:${url}`);
  },
  usePathname: () => "/",
}));

vi.mock("../../src/app/(panel)/actions", () => ({
  signOut: async () => undefined,
  createShopAction: async () => ({}),
}));

vi.mock("../../src/app/(panel)/create-shop-form", () => ({
  CreateShopForm: () => null,
}));

vi.mock("../../src/lib/data/access", () => ({
  resolvePanelAccess: async () => ({ destination: "create-shop" }),
}));

vi.mock("../../src/lib/supabase/server", () => ({
  createReadOnlySupabaseClient: async () => undefined,
}));

import PanelLayout from "../../src/app/(panel)/layout";

describe("Salir es una navegación de documento completo (T-06 · criterio 12)", () => {
  it("renders the sign-out as a POST form to /salir with no Server Action attached", async () => {
    const html = renderToStaticMarkup(await PanelLayout({ children: "contenido" }));

    expect(html).toMatch(/<form[^>]*action="\/salir"[^>]*method="POST"|<form[^>]*method="POST"[^>]*action="\/salir"/);
    expect(html).not.toContain("$ACTION");
  });
});
