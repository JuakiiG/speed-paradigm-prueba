// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReserveForm } from "../../src/app/(panel)/reservas/reserve-form";
import type { FormAction } from "../../src/lib/domain/form-state";

afterEach(cleanup);

const OPTIONS = [
  { id: "6f1c2a3e-8b7d-4e5f-9a0b-1c2d3e4f5a6b", label: "Café molido (CAF-500) · disponible 8" },
  { id: "7a2d3b4f-9c8e-4f6a-8b1c-2d3e4f5a6b7c", label: "Té verde (TE-1) · disponible 0" },
];

// T-07 criterion 8 (UX-01) and criterion 2 (R2 end to end): the form finds its fields by label, links errors to
// them, and sends the same key on every submit. The key is only replaced by the page after an accepted reservation.
describe("ReserveForm (T-07 · criterios 2 y 8, UX-01)", () => {
  it("finds the product and the quantity by their visible labels", () => {
    render(<ReserveForm action={vi.fn()} options={OPTIONS} idempotencyKey="clave-1" />);

    expect(screen.getByLabelText("Producto").tagName).toBe("SELECT");
    expect(screen.getByLabelText("Cantidad").getAttribute("type")).toBe("text");
    expect(screen.getByRole("button", { name: "Reservar" })).toBeTruthy();
  });

  it("links a quantity error to its field and announces it", async () => {
    const action = vi.fn(async () => ({ fieldErrors: { quantity: "Escribe una cantidad entera" } }));
    render(<ReserveForm action={action} options={OPTIONS} idempotencyKey="clave-1" />);

    fireEvent.click(screen.getByRole("button", { name: "Reservar" }));

    const error = await screen.findByText("Escribe una cantidad entera");
    const quantity = screen.getByLabelText("Cantidad");
    expect(error.getAttribute("role")).toBe("alert");
    expect(quantity.getAttribute("aria-invalid")).toBe("true");
    expect(quantity.getAttribute("aria-describedby")).toContain(error.id);
  });

  it("sends the same idempotency key on a repeated submit", async () => {
    const action = vi.fn<FormAction>(async () => ({}));
    const { container } = render(<ReserveForm action={action} options={OPTIONS} idempotencyKey="clave-1" />);
    const button = screen.getByRole("button", { name: "Reservar" });

    fireEvent.click(button);
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "Reservar" }).hasAttribute("disabled")).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Reservar" }));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));

    for (const [, formData] of action.mock.calls) {
      expect(formData.get("idempotencyKey")).toBe("clave-1");
    }
    expect(container.querySelector('input[name="idempotencyKey"]')?.getAttribute("value")).toBe("clave-1");
  });

  it("keeps the same key after a refused reservation", async () => {
    const action = vi.fn(async () => ({ message: "No hay stock suficiente. Disponibles ahora: 8" }));
    const { container } = render(<ReserveForm action={action} options={OPTIONS} idempotencyKey="clave-1" />);

    fireEvent.click(screen.getByRole("button", { name: "Reservar" }));

    expect(await screen.findByText("No hay stock suficiente. Disponibles ahora: 8")).toBeTruthy();
    expect(container.querySelector('input[name="idempotencyKey"]')?.getAttribute("value")).toBe("clave-1");
  });
});
