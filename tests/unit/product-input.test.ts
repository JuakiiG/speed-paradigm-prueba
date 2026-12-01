import { describe, expect, it } from "vitest";
import { isProductId, validateProductInput } from "../../src/lib/domain/product-input";

const VALID = { name: "Café molido", sku: "CAF-500", price: "12,50", stock: "10", threshold: "2" };

// T-06 criterion 2 and 6 (SEG-03): the form values are checked on the server, with limits, before any write.
describe("validateProductInput (T-06 · criterios 2 y 6)", () => {
  it("accepts well-formed values, trimming texts and turning the price into cents", () => {
    expect(validateProductInput({ ...VALID, name: "  Café molido  ", sku: " CAF-500 " })).toEqual({
      ok: true,
      value: { name: "Café molido", sku: "CAF-500", priceCents: 1250, stockOnHand: 10, lowStockThreshold: 2 },
    });
  });

  it.each([
    ["12,5", 1250],
    ["12.50", 1250],
    ["12", 1200],
    ["0", 0],
    ["0,01", 1],
    ["9999999,99", 999999999],
  ])("reads the price %j as %i cents", (price, cents) => {
    const result = validateProductInput({ ...VALID, price });
    expect(result.ok && result.value.priceCents).toBe(cents);
  });

  it.each(["-1", "-0,50", "12,345", "1e3", "NaN", "Infinity", "12,5 €", "1.000.000,00", "10000000", "", "   ", "abc"])(
    "refuses the price %j with a message on the price field",
    (price) => {
      const result = validateProductInput({ ...VALID, price });
      expect(result.ok).toBe(false);
      expect(result.ok ? undefined : result.fieldErrors.price).toBe(
        "Escribe un precio válido, por ejemplo 12,50 (hasta 9.999.999,99 €)",
      );
    },
  );

  it.each([
    ["stock", "0", 0],
    ["stock", "999999", 999999],
    ["threshold", "007", 7],
  ])("reads the whole number %s = %j as %i", (field, raw, expected) => {
    const result = validateProductInput({ ...VALID, [field]: raw });
    expect(result.ok && (field === "stock" ? result.value.stockOnHand : result.value.lowStockThreshold)).toBe(expected);
  });

  it.each(["-1", "1.5", "1,0", "NaN", "abc", "", "   ", "1000000", "1e2", "0x1F"])(
    "refuses the quantity %j on the stock field",
    (stock) => {
      const result = validateProductInput({ ...VALID, stock });
      expect(result.ok).toBe(false);
      expect(result.ok ? undefined : result.fieldErrors.stock).toBe(
        "Escribe la cantidad como un número entero entre 0 y 999.999",
      );
    },
  );

  it("refuses a negative or decimal low-stock threshold on its own field", () => {
    const result = validateProductInput({ ...VALID, threshold: "-3" });
    expect(result.ok ? undefined : result.fieldErrors).toEqual({
      threshold: "Escribe el umbral como un número entero entre 0 y 999.999",
    });
  });

  it("refuses an empty or blank name, and a name longer than 200 characters", () => {
    expect(validateProductInput({ ...VALID, name: "" })).toMatchObject({
      ok: false,
      fieldErrors: { name: "Escribe el nombre del producto" },
    });
    expect(validateProductInput({ ...VALID, name: "   " })).toMatchObject({
      ok: false,
      fieldErrors: { name: "Escribe el nombre del producto" },
    });
    expect(validateProductInput({ ...VALID, name: "a".repeat(200) }).ok).toBe(true);
    expect(validateProductInput({ ...VALID, name: "a".repeat(201) })).toMatchObject({
      ok: false,
      fieldErrors: { name: "El nombre no puede tener más de 200 caracteres" },
    });
  });

  it("refuses an empty SKU and a SKU longer than 64 characters", () => {
    expect(validateProductInput({ ...VALID, sku: "  " })).toMatchObject({
      ok: false,
      fieldErrors: { sku: "Escribe el SKU del producto" },
    });
    expect(validateProductInput({ ...VALID, sku: "s".repeat(64) }).ok).toBe(true);
    expect(validateProductInput({ ...VALID, sku: "s".repeat(65) })).toMatchObject({
      ok: false,
      fieldErrors: { sku: "El SKU no puede tener más de 64 caracteres" },
    });
  });

  it.each([undefined, null, 42, ["Café"], { texto: "Café" }, true])(
    "treats the non-text value %p as an empty field, never as data",
    (value) => {
      const result = validateProductInput({ name: value, sku: value, price: value, stock: value, threshold: value });
      expect(result.ok).toBe(false);
      expect(Object.keys(result.ok ? {} : result.fieldErrors).sort()).toEqual(["name", "price", "sku", "stock", "threshold"]);
    },
  );

  it("reports every wrong field at once, one message per field", () => {
    const result = validateProductInput({ name: "", sku: "", price: "x", stock: "-1", threshold: "1,5" });
    expect(result.ok).toBe(false);
    expect(result.ok ? [] : Object.keys(result.fieldErrors).sort()).toEqual(["name", "price", "sku", "stock", "threshold"]);
  });
});

describe("isProductId (SEG-03: the id in the address is checked before use)", () => {
  it("accepts a UUID in any letter case", () => {
    expect(isProductId("0b6f0e52-8a4d-4c1e-9d3a-2f5b7c8d9e10")).toBe(true);
    expect(isProductId("0B6F0E52-8A4D-4C1E-9D3A-2F5B7C8D9E10")).toBe(true);
  });

  it.each(["", " ", "nuevo", "1", "0b6f0e52-8a4d-4c1e-9d3a-2f5b7c8d9e1", "0b6f0e52-8a4d-4c1e-9d3a-2f5b7c8d9e10 ' or 1=1", 42, null, undefined])(
    "refuses %p",
    (value) => {
      expect(isProductId(value)).toBe(false);
    },
  );
});
