import { describe, expect, it } from "vitest";
import { formatUnits } from "../../src/lib/domain/unit-format";

// T-11 criterion 1: one unit is «1 ud»; any other amount is «N uds».
describe("cantidad en singular y plural (T-11 · criterio 1)", () => {
  it.each([
    [1, "1 ud"],
    [2, "2 uds"],
    [10, "10 uds"],
  ])("formats %i as «%s»", (quantity, texto) => {
    expect(formatUnits(quantity)).toBe(texto);
  });
});
