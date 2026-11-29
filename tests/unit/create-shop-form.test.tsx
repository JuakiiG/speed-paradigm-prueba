// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CreateShopForm } from "../../src/app/(panel)/create-shop-form";
import type { FormState } from "../../src/lib/domain/form-state";

afterEach(cleanup);

describe("CreateShopForm (UX-01, UX-02)", () => {
  it("finds the shop name field by its visible label", () => {
    render(<CreateShopForm action={vi.fn()} />);

    expect(screen.getByLabelText("Nombre de tu tienda").getAttribute("type")).toBe("text");
  });

  it("links an invalid name to its field with aria-describedby", async () => {
    const action = vi.fn(async () => ({ fieldErrors: { name: "Escribe el nombre de tu tienda" } }));
    render(<CreateShopForm action={action} />);

    fireEvent.click(screen.getByRole("button", { name: "Crear tienda" }));

    const error = await screen.findByText("Escribe el nombre de tu tienda");
    const name = screen.getByLabelText("Nombre de tu tienda");
    expect(error.getAttribute("role")).toBe("alert");
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(name.getAttribute("aria-describedby")).toContain(error.id);
  });

  it("shows a pending label and disables the button while the shop is created", async () => {
    const action = vi.fn(() => new Promise<FormState>(() => undefined));
    render(<CreateShopForm action={action} />);

    fireEvent.click(screen.getByRole("button", { name: "Crear tienda" }));

    const pending = await screen.findByRole("button", { name: "Creando tienda…" });
    expect(pending.hasAttribute("disabled")).toBe(true);
  });
});
