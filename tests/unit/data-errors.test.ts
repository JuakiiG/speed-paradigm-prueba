import { describe, expect, it } from "vitest";
import { type DataErrorContext, translateDataError } from "../../src/lib/domain/data-errors";

const GENERIC = "Ha ocurrido un error inesperado. Inténtalo de nuevo";

describe("translateDataError: domain codes", () => {
  it.each([
    ["RS001", "La cantidad debe ser un número entero entre 1 y 10.000"],
    ["RS002", "La clave de la reserva no es válida"],
    ["RS003", "No hay stock suficiente para esa cantidad"],
    ["RS004", "Producto no encontrado"],
    ["RS005", "Esa reserva ya se hizo con otros datos"],
    ["RS006", "El producto tiene reservas y no se puede borrar"],
    ["RS008", "Reserva no encontrada"],
    ["RS009", "La reserva ha caducado"],
    ["RS010", "La reserva ya no está pendiente"],
  ])("maps %s to its Spanish message", (code, message) => {
    expect(translateDataError(code, "other")).toBe(message);
  });

  it("treats the retired RS007 as an unknown error", () => {
    expect(translateDataError("RS007", "other")).toBe(GENERIC);
  });
});

describe("translateDataError: database and PostgREST codes", () => {
  it.each(["42501", "28000"])("asks the user to sign in for %s", (code) => {
    expect(translateDataError(code, "other")).toBe("Inicia sesión para continuar");
    expect(translateDataError(code, "create-shop")).toBe("Inicia sesión para continuar");
  });

  it("reads 23505 as a duplicated SKU only in the product context", () => {
    expect(translateDataError("23505", "product")).toBe("Ya existe un producto con ese SKU");
  });

  it("answers 23505 with the generic message outside the shop and product contexts (H6)", () => {
    expect(translateDataError("23505", "other")).toBe(GENERIC);
  });

  it("reads 23505 as an existing shop when creating a shop, not as a SKU", () => {
    expect(translateDataError("23505", "create-shop")).toBe("Ya perteneces a una tienda");
  });

  it("answers an invalid shop name (22023) with our own message", () => {
    expect(translateDataError("22023", "create-shop")).toBe("El nombre de la tienda no es válido");
  });
});

describe("translateDataError: never leaks the original text", () => {
  it.each<[string | null | undefined, DataErrorContext]>([
    ["XX000", "other"],
    [undefined, "other"],
    [null, "create-shop"],
    ["", "other"],
  ])("answers the generic message for code %p", (code, context) => {
    expect(translateDataError(code, context)).toBe(GENERIC);
  });

  it("never returns a message that contains the code or Postgres wording", () => {
    const message = translateDataError("RS003", "other");
    expect(message).not.toMatch(/RS\d{3}|ERROR|violates|constraint/i);
  });
});
