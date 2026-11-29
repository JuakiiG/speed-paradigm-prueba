import type { Result } from "./result";

// Same limit as the database (create_shop accepts 1 to 120 characters after trimming).
const MAX_LENGTH = 120;

// Anything that is not text is refused like an empty name: the form never sends other types.
export function validateShopName(input: unknown): Result<string> {
  const name = typeof input === "string" ? input.trim() : "";
  if (name.length === 0) {
    return { ok: false, message: "Escribe el nombre de tu tienda" };
  }
  if (name.length > MAX_LENGTH) {
    return { ok: false, message: "El nombre no puede tener más de 120 caracteres" };
  }
  return { ok: true, value: name };
}
