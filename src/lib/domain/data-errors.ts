// Which operation failed. It decides what a unique violation (23505) means: a duplicated shop, a duplicated SKU,
// or nothing we can name (generic). Never guessed from the error text.
export type DataErrorContext = "create-shop" | "product" | "other";

export const GENERIC_ERROR_MESSAGE = "Ha ocurrido un error inesperado. Inténtalo de nuevo";
export const SIGN_IN_REQUIRED_MESSAGE = "Inicia sesión para continuar";
export const PRODUCT_NOT_FOUND_MESSAGE = "Producto no encontrado";
// Postgres 23514 on a product means the check "physical stock >= reserved" failed: the only check an update can
// trip once the form has validated the other values.
export const PRODUCT_RESERVED_STOCK_MESSAGE = "No puedes bajar el stock físico por debajo de las unidades reservadas";

// Messages are written here, never copied from the database: Postgres wording must not reach the screen.
const MESSAGES_BY_CODE = new Map<string, string>([
  ["RS001", "La cantidad debe ser un número entero entre 1 y 10.000"],
  ["RS002", "La clave de la reserva no es válida"],
  ["RS003", "No hay stock suficiente para esa cantidad"],
  ["RS004", PRODUCT_NOT_FOUND_MESSAGE],
  ["RS005", "Esa reserva ya se hizo con otros datos"],
  ["RS006", "El producto tiene reservas y no se puede borrar"],
  ["RS008", "Reserva no encontrada"],
  ["RS009", "La reserva ha caducado"],
  ["RS010", "La reserva ya no está pendiente"],
  ["42501", SIGN_IN_REQUIRED_MESSAGE],
  ["28000", SIGN_IN_REQUIRED_MESSAGE],
  ["22023", "El nombre de la tienda no es válido"],
]);

// Maps a database or PostgREST error code to a Spanish message. Unknown codes and RS007 (retired) get the generic one.
export function translateDataError(code: string | null | undefined, context: DataErrorContext): string {
  if (!code) {
    return GENERIC_ERROR_MESSAGE;
  }
  if (code === "23505") {
    if (context === "create-shop") {
      return "Ya perteneces a una tienda";
    }
    return context === "product" ? "Ya existe un producto con ese SKU" : GENERIC_ERROR_MESSAGE;
  }
  if (code === "23514" && context === "product") {
    return PRODUCT_RESERVED_STOCK_MESSAGE;
  }
  return MESSAGES_BY_CODE.get(code) ?? GENERIC_ERROR_MESSAGE;
}
