// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LoginForm } from "../../src/app/login/login-form";
import type { FormState } from "../../src/lib/domain/form-state";

afterEach(cleanup);

describe("LoginForm (UX-01, UX-02)", () => {
  it("finds each field by its visible label", () => {
    render(<LoginForm action={vi.fn()} />);

    expect(screen.getByLabelText("Correo electrónico").getAttribute("type")).toBe("email");
    expect(screen.getByLabelText("Contraseña").getAttribute("type")).toBe("password");
  });

  it("links a field error to its field and announces it", async () => {
    const action = vi.fn(async () => ({ fieldErrors: { email: "Escribe tu correo" } }));
    render(<LoginForm action={action} />);

    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    const error = await screen.findByText("Escribe tu correo");
    const email = screen.getByLabelText("Correo electrónico");
    expect(error.getAttribute("role")).toBe("alert");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(email.getAttribute("aria-describedby")).toContain(error.id);
  });

  it("shows the single sign-in failure message from the action", async () => {
    const action = vi.fn(async () => ({ message: "Correo o contraseña incorrectos" }));
    render(<LoginForm action={action} />);

    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Correo o contraseña incorrectos");
  });

  it("keeps the email the user typed after a failed attempt", async () => {
    const action = vi.fn(async () => ({
      message: "Correo o contraseña incorrectos",
      values: { email: "ana@example.test" },
    }));
    render(<LoginForm action={action} />);

    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    await screen.findByRole("alert");
    expect(screen.getByLabelText<HTMLInputElement>("Correo electrónico").value).toBe("ana@example.test");
  });

  it("shows a pending label and disables the button while the action runs", async () => {
    const action = vi.fn(() => new Promise<FormState>(() => undefined));
    render(<LoginForm action={action} />);

    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    const pending = await screen.findByRole("button", { name: "Entrando…" });
    expect(pending.hasAttribute("disabled")).toBe(true);
  });
});
