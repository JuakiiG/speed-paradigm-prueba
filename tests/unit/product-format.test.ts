import { describe, expect, it } from "vitest";
import { formatPriceInput } from "../../src/lib/domain/product-format";

// T-06 criterion 3: an edit starts from the price as the user would type it, so it round-trips with the input rules.
describe("formatPriceInput (T-06 · criterio 3)", () => {
  it.each([
    [0, "0,00"],
    [5, "0,05"],
    [1250, "12,50"],
    [1234567, "12345,67"],
  ])("writes %i cents as %j", (cents, text) => {
    expect(formatPriceInput(cents)).toBe(text);
  });
});
