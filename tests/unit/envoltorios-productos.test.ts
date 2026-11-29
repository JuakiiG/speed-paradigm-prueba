import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PanelState } from "../../src/lib/data/access";
import type { ProductDto } from "../../src/lib/data/products";
import type { FormState } from "../../src/lib/domain/form-state";

// T-06 (criteria 1–4, 5 and 9): the new pages and Server Actions obey the access decision and the data functions.
// `redirect` and `notFound` are doubles that throw recognisable errors, as the real ones do (see envoltorios-acceso).
const doubles = vi.hoisted(() => ({
  resolvePanelAccess: vi.fn<(client: unknown) => Promise<PanelState>>(),
  listProducts: vi.fn<(client: unknown) => Promise<{ ok: true; value: ProductDto[] } | { ok: false; message: string }>>(),
  getProduct: vi.fn<(client: unknown, id: string) => Promise<{ ok: true; value: ProductDto | null } | { ok: false; message: string }>>(),
  createProductFromForm: vi.fn<(client: unknown, values: unknown) => Promise<unknown>>(),
  updateProductFromForm: vi.fn<(client: unknown, id: string, values: unknown) => Promise<unknown>>(),
  revalidatePath: vi.fn<(path: string) => void>(),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string): never => {
    throw new Error(`redirect:${url}`);
  },
  notFound: (): never => {
    throw new Error("notFound");
  },
}));

vi.mock("next/cache", () => ({ revalidatePath: doubles.revalidatePath }));

vi.mock("../../src/lib/data/access", () => ({ resolvePanelAccess: doubles.resolvePanelAccess }));

vi.mock("../../src/lib/data/products", () => ({
  listProducts: doubles.listProducts,
  getProduct: doubles.getProduct,
  createProductFromForm: doubles.createProductFromForm,
  updateProductFromForm: doubles.updateProductFromForm,
}));

vi.mock("../../src/lib/supabase/server", () => ({
  createReadOnlySupabaseClient: async () => "lectura",
  createActionSupabaseClient: async () => "accion",
}));

vi.mock("../../src/app/(panel)/productos/product-form", () => ({
  ProductForm: ({ submitLabel }: { submitLabel: string }) => `formulario:${submitLabel}`,
}));

import ProductCreatePage from "../../src/app/(panel)/productos/nuevo/page";
import ProductEditPage from "../../src/app/(panel)/productos/[id]/page";
import ProductsPage from "../../src/app/(panel)/productos/page";
import { createProductAction, updateProductAction } from "../../src/app/(panel)/productos/actions";

const PANEL: PanelState = { destination: "panel", shop: { id: "t-1", name: "Tienda de prueba" } };
const PRODUCT_ID = "0b6f0e52-8a4d-4c1e-9d3a-2f5b7c8d9e10";
const PRODUCT: ProductDto = {
  id: PRODUCT_ID,
  name: "Café molido",
  sku: "CAF-500",
  priceCents: 1250,
  stockOnHand: 4,
  stockReserved: 1,
  lowStockThreshold: 3,
};

// The page props of the edit route: the id comes in `params`; `searchParams` is required by the type.
function editProps(id: string) {
  return { params: Promise.resolve({ id }), searchParams: Promise.resolve({}) };
}

beforeEach(() => {
  doubles.resolvePanelAccess.mockReset();
  doubles.listProducts.mockReset();
  doubles.getProduct.mockReset();
  doubles.createProductFromForm.mockReset();
  doubles.updateProductFromForm.mockReset();
  doubles.revalidatePath.mockReset();
});

describe("productos: acceso antes de enseñar nada (T-06 · criterio 9 y decisión de acceso)", () => {
  it.each([
    ["la lista", () => ProductsPage()],
    ["el alta", () => ProductCreatePage()],
    ["la ficha", () => ProductEditPage(editProps(PRODUCT_ID))],
  ])("sends a visitor without session away from %s to /login and reads nothing", async (_name, render) => {
    doubles.resolvePanelAccess.mockResolvedValueOnce({ destination: "login" });

    await expect(render()).rejects.toThrow("redirect:/login");
    expect(doubles.listProducts).not.toHaveBeenCalled();
    expect(doubles.getProduct).not.toHaveBeenCalled();
  });

  it.each([
    ["la lista", () => ProductsPage()],
    ["el alta", () => ProductCreatePage()],
  ])("sends a user without shop from %s to the shop creation at /", async (_name, render) => {
    doubles.resolvePanelAccess.mockResolvedValueOnce({ destination: "create-shop" });

    await expect(render()).rejects.toThrow("redirect:/");
  });
});

describe("lista de productos (T-06 · criterios 1 y 4)", () => {
  it("shows the unreadable-shop message and no table when the access state is unavailable", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce({ destination: "unavailable", message: "Error de lectura" });

    const html = renderToStaticMarkup(await ProductsPage());

    expect(html).toContain("Error de lectura");
    expect(html).not.toContain("<table");
    expect(doubles.listProducts).not.toHaveBeenCalled();
  });

  it("offers a call to create the first product when the shop has none", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce(PANEL);
    doubles.listProducts.mockResolvedValueOnce({ ok: true, value: [] });

    const html = renderToStaticMarkup(await ProductsPage());

    expect(html).toContain("Todavía no tienes productos");
    expect(html).toContain('href="/productos/nuevo"');
    expect(html).not.toContain("<table");
  });

  it("shows euros, physical, reserved and available stock, and a text warning when the available stock is under the threshold", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce(PANEL);
    doubles.listProducts.mockResolvedValueOnce({
      ok: true,
      value: [PRODUCT, { ...PRODUCT, id: "x", sku: "OK-1", stockOnHand: 20, stockReserved: 0, lowStockThreshold: 3 }],
    });

    const html = renderToStaticMarkup(await ProductsPage()).replace(/ /g, " ");

    expect(html).toContain("12,50 €");
    expect(html).toContain("Disponible");
    expect(html).toContain(">3<");
    expect(html).toContain("Stock bajo");
    expect(html.split("Stock bajo").length - 1).toBe(1);
  });

  it("reports a read error instead of an empty table", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce(PANEL);
    doubles.listProducts.mockResolvedValueOnce({ ok: false, message: "Ha ocurrido un error inesperado. Inténtalo de nuevo" });

    const html = renderToStaticMarkup(await ProductsPage());

    expect(html).toContain("Ha ocurrido un error inesperado");
    expect(html).not.toContain("Todavía no tienes productos");
  });
});

describe("alta y ficha de producto (T-06 · criterios 2 y 3)", () => {
  it("shows the creation form for a user with shop", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce(PANEL);

    expect(renderToStaticMarkup(await ProductCreatePage())).toContain("formulario:Guardar producto");
  });

  it("answers an unknown or malformed product address with not-found, without reading the data", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce(PANEL);

    await expect(ProductEditPage(editProps("no-es-un-id"))).rejects.toThrow("notFound");
    expect(doubles.getProduct).not.toHaveBeenCalled();
  });

  it("answers with not-found when the shop has no such product", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce(PANEL);
    doubles.getProduct.mockResolvedValueOnce({ ok: true, value: null });

    await expect(ProductEditPage(editProps(PRODUCT_ID))).rejects.toThrow("notFound");
  });

  it("shows the edit form for a product of the shop", async () => {
    doubles.resolvePanelAccess.mockResolvedValueOnce(PANEL);
    doubles.getProduct.mockResolvedValueOnce({ ok: true, value: PRODUCT });

    expect(renderToStaticMarkup(await ProductEditPage(editProps(PRODUCT_ID)))).toContain(
      "formulario:Guardar cambios",
    );
  });
});

describe("Server Actions de productos: envoltorios (T-06 · criterios 2 y 3)", () => {
  it("creates the product and goes back to the list", async () => {
    doubles.createProductFromForm.mockResolvedValueOnce({ ok: true, value: PRODUCT_ID });
    const formData = new FormData();
    formData.set("name", "Café molido");

    await expect(createProductAction({}, formData)).rejects.toThrow("redirect:/productos");
    expect(doubles.createProductFromForm).toHaveBeenCalledWith("accion", {
      name: "Café molido",
      sku: "",
      price: "",
      stock: "",
      threshold: "",
    });
    expect(doubles.revalidatePath).toHaveBeenCalledWith("/productos");
  });

  it("returns the field errors and the typed values, and redirects nowhere", async () => {
    doubles.createProductFromForm.mockResolvedValueOnce({
      ok: false,
      fieldErrors: { price: "Escribe un precio válido" },
    });
    const formData = new FormData();
    formData.set("name", "Café");
    formData.set("price", "-1");

    const state: FormState = await createProductAction({}, formData);

    expect(state).toEqual({
      fieldErrors: { price: "Escribe un precio válido" },
      message: undefined,
      values: { name: "Café", sku: "", price: "-1", stock: "", threshold: "" },
    });
    expect(doubles.revalidatePath).not.toHaveBeenCalled();
  });

  it("passes the bound product id to the data layer when adjusting a product", async () => {
    doubles.updateProductFromForm.mockResolvedValueOnce({ ok: true, value: null });

    await expect(updateProductAction(PRODUCT_ID, {}, new FormData())).rejects.toThrow("redirect:/productos");
    expect(doubles.updateProductFromForm).toHaveBeenCalledWith("accion", PRODUCT_ID, {
      name: "",
      sku: "",
      price: "",
      stock: "",
      threshold: "",
    });
    expect(doubles.revalidatePath).toHaveBeenCalledWith("/");
  });
});
