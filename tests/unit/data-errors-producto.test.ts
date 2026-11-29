import { describe, expect, it } from "vitest";
import { translateDataError } from "../../src/lib/domain/data-errors";

// T-06 criterion 3: lowering the physical stock below the reserved units is refused by the database (23514)
// and must reach the user as a domain message, and only in the product context.
describe("translateDataError: stock below the reserved units (T-06 · criterio 3)", () => {
  it("explains the refusal in the product context", () => {
    expect(translateDataError("23514", "product")).toBe(
      "No puedes bajar el stock físico por debajo de las unidades reservadas",
    );
  });

  it("does not give that message outside the product context", () => {
    expect(translateDataError("23514", "other")).toBe("Ha ocurrido un error inesperado. Inténtalo de nuevo");
  });
});
