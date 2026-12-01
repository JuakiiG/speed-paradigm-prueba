import { describe, expect, it } from "vitest";
import { validateShopName } from "../../src/lib/domain/shop-name";

describe("validateShopName", () => {
  it("accepts a name and trims its edges", () => {
    expect(validateShopName("  Tienda de Ana  ")).toEqual({ ok: true, value: "Tienda de Ana" });
  });

  it("accepts exactly 120 characters and rejects 121", () => {
    expect(validateShopName("a".repeat(120))).toEqual({ ok: true, value: "a".repeat(120) });
    expect(validateShopName("a".repeat(121)).ok).toBe(false);
  });

  it.each(["", "   ", "\t\n"])("rejects an empty or blank name %j", (input) => {
    expect(validateShopName(input).ok).toBe(false);
  });

  it.each([undefined, null, 42, ["Tienda"], { name: "Tienda" }])("rejects a non-text value %p", (input) => {
    expect(validateShopName(input).ok).toBe(false);
  });

  it("gives the user a Spanish message for each refusal", () => {
    const empty = validateShopName("");
    const long = validateShopName("a".repeat(121));
    expect(empty).toEqual({ ok: false, message: "Escribe el nombre de tu tienda" });
    expect(long).toEqual({ ok: false, message: "El nombre no puede tener más de 120 caracteres" });
  });
});
