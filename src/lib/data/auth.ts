import "server-only";
import { type FormOutcome } from "../domain/form-state";
import { GENERIC_ERROR_MESSAGE } from "../domain/data-errors";
import { validateLoginInput } from "../domain/login-input";
import { translateSignInError } from "../domain/sign-in-errors";
import type { AppSupabaseClient } from "./types";

// Validates the form values first: a malformed value never reaches Auth. Then asks Auth for a password session.
export async function signInWithForm(
  client: AppSupabaseClient,
  values: { email: unknown; password: unknown },
): Promise<FormOutcome<null>> {
  const checked = validateLoginInput(values);
  if (!checked.ok) {
    return { ok: false, fieldErrors: checked.fieldErrors };
  }

  const { error } = await client.auth.signInWithPassword(checked.value);
  if (error) {
    // Only the code is logged: the message can echo the address the user typed.
    if (error.code !== "invalid_credentials") {
      console.error("[login] fallo inesperado al iniciar sesión, código:", error.code ?? "sin código");
    }
    return { ok: false, fieldErrors: {}, message: translateSignInError(error.code) };
  }
  return { ok: true, value: null };
}

// Ends the session on Auth and in the cookies that the client holds.
export async function signOutSession(client: AppSupabaseClient): Promise<FormOutcome<null>> {
  const { error } = await client.auth.signOut();
  if (error) {
    console.error("[sesión] no se pudo cerrar la sesión, código:", error.code ?? "sin código");
    return { ok: false, fieldErrors: {}, message: GENERIC_ERROR_MESSAGE };
  }
  return { ok: true, value: null };
}
