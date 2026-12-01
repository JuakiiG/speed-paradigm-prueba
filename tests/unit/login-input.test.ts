import { describe, expect, it } from "vitest";
import { validateLoginInput } from "../../src/lib/domain/login-input";

// H1 (SEG-03): the login checks type, format and length on the server before Auth is called.
describe("validateLoginInput (SEG-03)", () => {
  it("accepts a well-formed address, trimming only the address", () => {
    expect(validateLoginInput({ email: "  ana@example.test ", password: "secreta-123" })).toEqual({
      ok: true,
      value: { email: "ana@example.test", password: "secreta-123" },
    });
  });

  it("keeps the password exactly as typed (spaces included)", () => {
    expect(validateLoginInput({ email: "ana@example.test", password: " con espacios " })).toEqual({
      ok: true,
      value: { email: "ana@example.test", password: " con espacios " },
    });
  });

  it("refuses empty and blank fields with one message per field", () => {
    expect(validateLoginInput({ email: "   ", password: "" })).toEqual({
      ok: false,
      fieldErrors: { email: "Escribe tu correo electrónico", password: "Escribe tu contraseña" },
    });
  });

  it.each(["ana.example.test", "ana@", "@example.test", "ana@example", "ana @example.test", "ana@@example.test"])(
    "refuses a malformed address %j",
    (email) => {
      const result = validateLoginInput({ email, password: "x" });
      expect(result.ok).toBe(false);
      expect(result.fieldErrors?.email).toBe("Escribe un correo electrónico válido");
    },
  );

  it("refuses an address longer than 254 characters", () => {
    const email = `${"a".repeat(245)}@example.test`;
    expect(validateLoginInput({ email, password: "x" }).fieldErrors?.email).toBe(
      "El correo no puede tener más de 254 caracteres",
    );
  });

  it("accepts a password of 72 bytes and refuses 73", () => {
    expect(validateLoginInput({ email: "ana@example.test", password: "p".repeat(72) }).ok).toBe(true);
    expect(validateLoginInput({ email: "ana@example.test", password: "p".repeat(73) }).fieldErrors?.password).toBe(
      "La contraseña no puede tener más de 72 caracteres",
    );
  });

  it("counts the password limit in bytes, not characters", () => {
    // 37 × "ñ" is 74 bytes in UTF-8 but only 37 characters.
    expect(validateLoginInput({ email: "ana@example.test", password: "ñ".repeat(37) }).ok).toBe(false);
  });

  it.each([undefined, null, 42, ["ana@example.test"], { email: "ana@example.test" }])(
    "refuses a non-text value %p as an empty field",
    (value) => {
      const result = validateLoginInput({ email: value, password: value });
      expect(result.ok).toBe(false);
      expect(result.fieldErrors).toEqual({
        email: "Escribe tu correo electrónico",
        password: "Escribe tu contraseña",
      });
    },
  );
});
