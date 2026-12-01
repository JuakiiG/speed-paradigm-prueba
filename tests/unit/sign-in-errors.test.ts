import { describe, expect, it } from "vitest";
import { translateSignInError } from "../../src/lib/domain/sign-in-errors";

describe("translateSignInError", () => {
  it("gives one message for wrong credentials, without saying which field failed", () => {
    expect(translateSignInError("invalid_credentials")).toBe("Correo o contraseña incorrectos");
  });

  it("gives a generic message for any other failure, never the Auth text", () => {
    expect(translateSignInError("over_request_rate_limit")).toBe(
      "No se pudo iniciar sesión. Inténtalo de nuevo",
    );
    expect(translateSignInError(undefined)).toBe("No se pudo iniciar sesión. Inténtalo de nuevo");
  });
});
