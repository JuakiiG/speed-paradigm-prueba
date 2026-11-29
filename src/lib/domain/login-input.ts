// Limits and format of the login form. Checked on the server before Auth sees the values (SEG-03).
export type LoginInput = { email: string; password: string };

export type LoginCheck =
  | { ok: true; value: LoginInput; fieldErrors?: undefined }
  | { ok: false; fieldErrors: Record<string, string>; value?: undefined };

const EMAIL_MAX_LENGTH = 254;
// Auth hashes passwords with bcrypt, which only uses the first 72 bytes; longer values are refused instead.
const PASSWORD_MAX_BYTES = 72;
// Deliberately simple: Auth does the real check. This only rejects values that cannot be an address.
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Non-text values count as empty: the form never sends anything else.
export function validateLoginInput(input: { email: unknown; password: unknown }): LoginCheck {
  const email = typeof input.email === "string" ? input.email.trim() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const fieldErrors: Record<string, string> = {};

  if (email.length === 0) {
    fieldErrors.email = "Escribe tu correo electrónico";
  } else if (email.length > EMAIL_MAX_LENGTH) {
    fieldErrors.email = "El correo no puede tener más de 254 caracteres";
  } else if (!EMAIL_FORMAT.test(email)) {
    fieldErrors.email = "Escribe un correo electrónico válido";
  }

  if (password.length === 0) {
    fieldErrors.password = "Escribe tu contraseña";
  } else if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) {
    fieldErrors.password = "La contraseña no puede tener más de 72 caracteres";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }
  return { ok: true, value: { email, password } };
}
