// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductForm } from "../../src/app/(panel)/productos/product-form";

afterEach(cleanup);

// T-06 criterion 7 (UX-01, UX-02): each field is found by its label, errors are linked to their field and announced.
describe("ProductForm (T-06 · criterio 7, UX-01)", () => {
  it("finds every field of the product by its visible label", () => {
    render(<ProductForm action={vi.fn()} submitLabel="Guardar producto" />);

    expect(screen.getByLabelText("Nombre").getAttribute("type")).toBe("text");
    expect(screen.getByLabelText("SKU")).toBeTruthy();
    expect(screen.getByLabelText("Precio (€)")).toBeTruthy();
    expect(screen.getByLabelText("Stock físico")).toBeTruthy();
    expect(screen.getByLabelText("Umbral de stock bajo")).toBeTruthy();
  });

  it("links a field error to its field and announces it", async () => {
    const action = vi.fn(async () => ({ fieldErrors: { price: "Escribe un precio válido" } }));
    render(<ProductForm action={action} submitLabel="Guardar producto" />);

    fireEvent.click(screen.getByRole("button", { name: "Guardar producto" }));

    const error = await screen.findByText("Escribe un precio válido");
    const price = screen.getByLabelText("Precio (€)");
    expect(error.getAttribute("role")).toBe("alert");
    expect(price.getAttribute("aria-invalid")).toBe("true");
    expect(price.getAttribute("aria-describedby")).toContain(error.id);
  });

  it("keeps what the user typed after a failed submit", async () => {
    const action = vi.fn(async () => ({
      fieldErrors: { stock: "Escribe la cantidad" },
      values: { name: "Café", sku: "CAF-1", price: "12,5", stock: "-1", threshold: "2" },
    }));
    render(<ProductForm action={action} submitLabel="Guardar producto" />);

    fireEvent.click(screen.getByRole("button", { name: "Guardar producto" }));

    expect(await screen.findByText("Escribe la cantidad")).toBeTruthy();
    expect(screen.getByLabelText("Nombre").getAttribute("value")).toBe("Café");
    expect(screen.getByLabelText("Stock físico").getAttribute("value")).toBe("-1");
  });

  it("starts with the values of the product it edits", () => {
    render(
      <ProductForm
        action={vi.fn()}
        submitLabel="Guardar cambios"
        initialValues={{ name: "Café molido", sku: "CAF-500", price: "12,50", stock: "4", threshold: "3" }}
      />,
    );

    expect(screen.getByLabelText("Precio (€)").getAttribute("value")).toBe("12,50");
    expect(screen.getByLabelText("SKU").getAttribute("value")).toBe("CAF-500");
  });

  it("shows the message of the whole action when it is not tied to one field", async () => {
    const action = vi.fn(async () => ({ message: "Ya existe un producto con ese SKU" }));
    render(<ProductForm action={action} submitLabel="Guardar producto" />);

    fireEvent.click(screen.getByRole("button", { name: "Guardar producto" }));

    expect((await screen.findByText("Ya existe un producto con ese SKU")).getAttribute("role")).toBe("alert");
  });
});
