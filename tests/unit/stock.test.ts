import { describe, expect, it } from "vitest";
import { availableStock, isLowStock } from "../../src/lib/domain/stock";
import { formatEuros } from "../../src/lib/domain/product-format";

// T-06 criteria 1, 4 and 6: available stock and the low-stock warning are computed in one place.
describe("availableStock and isLowStock (T-06 · criterios 1 y 4)", () => {
  it("subtracts the reserved units from the physical stock", () => {
    expect(availableStock(10, 3)).toBe(7);
    expect(availableStock(5, 5)).toBe(0);
  });

  it("warns when the available stock is equal to or below the threshold", () => {
    expect(isLowStock(10, 3, 7)).toBe(true);
    expect(isLowStock(10, 3, 6)).toBe(false);
    expect(isLowStock(5, 5, 0)).toBe(true);
  });

  it("does not warn when the threshold is 0 and some stock is available", () => {
    expect(isLowStock(1, 0, 0)).toBe(false);
  });
});

describe("formatEuros (T-06 · criterio 1: euros con formato español)", () => {
  it.each([
    [0, "0,00 €"],
    [1250, "12,50 €"],
    [1234567, "12.345,67 €"],
  ])("formats %i cents as %j", (cents, text) => {
    expect(formatEuros(cents).replace(/ /g, " ")).toBe(text);
  });
});
