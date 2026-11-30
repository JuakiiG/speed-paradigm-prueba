import { describe, expect, it } from "vitest";
import { isNamedRefusal, namedRefusalMessage } from "../../src/lib/domain/decision-refusal";

// T-10 criterion 1: the notice names the reservation only for the codes that mean "it was there and is not pending".
const RESERVATION = { productName: "Cafetera", quantity: 2 };

describe("aviso de una decisión rechazada que nombra su reserva (T-10 · criterio 1)", () => {
  it("names the product and the quantity for a reservation that is no longer pending", () => {
    expect(namedRefusalMessage("cancel", "RS010", RESERVATION)).toBe(
      "No se pudo cancelar la reserva de Cafetera (2 uds): ya no está pendiente.",
    );
  });

  // T-11 criterion 2: one unit is written in the singular.
  it("writes the singular for a reservation of one unit", () => {
    expect(namedRefusalMessage("cancel", "RS010", { productName: "Cafetera", quantity: 1 })).toBe(
      "No se pudo cancelar la reserva de Cafetera (1 ud): ya no está pendiente.",
    );
  });

  it("says that the reservation expired when the confirmation is refused for that reason", () => {
    expect(namedRefusalMessage("confirm", "RS009", RESERVATION)).toBe(
      "No se pudo confirmar la reserva de Cafetera (2 uds): ha caducado.",
    );
  });

  it.each([["RS008"], ["RS003"], ["42501"], [undefined], [null], [""]])("gives no name for the code %s", (code) => {
    expect(isNamedRefusal(code)).toBe(false);
    expect(namedRefusalMessage("confirm", code, RESERVATION)).toBeNull();
  });
});
