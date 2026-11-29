import "server-only";
import { type DataErrorContext, GENERIC_ERROR_MESSAGE, translateDataError } from "../domain/data-errors";

// Turns a failed database call into a typed result. Unexpected failures are logged by code only,
// because the message and details of a database error can contain row data.
export function failure(error: { code?: string | null }, context: DataErrorContext): { ok: false; message: string } {
  const message = translateDataError(error.code, context);
  if (message === GENERIC_ERROR_MESSAGE) {
    console.error("[datos] error inesperado de la base, código:", error.code ?? "sin código");
  }
  return { ok: false, message };
}
