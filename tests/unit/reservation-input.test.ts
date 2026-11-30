import { describe, expect, it } from "vitest";
import { isReservationId, validateReservationInput } from "../../src/lib/domain/reservation-input";

const PRODUCT = "6f1c2a3e-8b7d-4e5f-9a0b-1c2d3e4f5a6b";
const KEY = "0b9f4c1e-2d3a-4b5c-8d6e-7f8091a2b3c4";
const VALID = { productId: PRODUCT, quantity: "3", idempotencyKey: KEY };

// T-07 criterion 1 (SEG-03): the reservation is checked on the server before the rpc, with limits.
// The null and missing cases are the ones H1 of T-03b asks for.
describe("validateReservationInput (T-07 · criterio 1)", () => {
  it("accepts a product uuid, a whole quantity and a key", () => {
    expect(validateReservationInput(VALID)).toEqual({
      ok: true,
      value: { productId: PRODUCT, quantity: 3, idempotencyKey: KEY },
    });
  });

  it.each([
    ["1", 1],
    [" 10000 ", 10000],
  ])("reads the quantity %j as %i", (quantity, expected) => {
    const result = validateReservationInput({ ...VALID, quantity });
    expect(result.ok && result.value.quantity).toBe(expected);
  });

  it.each(["0", "-1", "1.5", "1e3", "NaN", "10001", "99999", "", "   ", "abc", "3,5", "+3", "3 uds"])(
    "refuses the quantity %j with a message on the quantity field",
    (quantity) => {
      const result = validateReservationInput({ ...VALID, quantity });
      expect(result.ok).toBe(false);
      expect(!result.ok && result.fieldErrors.quantity).toBeTruthy();
    },
  );

  it.each([null, undefined, 3, true])("refuses a quantity that is not text (%j)", (quantity) => {
    const result = validateReservationInput({ ...VALID, quantity });
    expect(result.ok).toBe(false);
    expect(!result.ok && result.fieldErrors.quantity).toBeTruthy();
  });

  it.each(["", "no-es-uuid", "6f1c2a3e-8b7d-4e5f-9a0b-1c2d3e4f5a", null, undefined])(
    "refuses the product %j before any database call",
    (productId) => {
      const result = validateReservationInput({ ...VALID, productId });
      expect(result.ok).toBe(false);
      expect(!result.ok && result.fieldErrors.productId).toBeTruthy();
    },
  );

  it.each(["", "   ", "a".repeat(101), null])("refuses the idempotency key %j with a message", (idempotencyKey) => {
    const result = validateReservationInput({ ...VALID, idempotencyKey });
    expect(result.ok).toBe(false);
    expect(!result.ok && result.message).toBeTruthy();
  });

  it("accepts a key of exactly 100 characters", () => {
    expect(validateReservationInput({ ...VALID, idempotencyKey: "k".repeat(100) }).ok).toBe(true);
  });

  it("reports the wrong product and the wrong quantity together", () => {
    const result = validateReservationInput({ productId: "", quantity: "0", idempotencyKey: KEY });
    expect(!result.ok && Object.keys(result.fieldErrors).sort()).toEqual(["productId", "quantity"]);
  });
});

describe("isReservationId (T-07 · criterio 1)", () => {
  it("accepts a uuid and refuses anything else", () => {
    expect(isReservationId(PRODUCT)).toBe(true);
    expect(isReservationId("")).toBe(false);
    expect(isReservationId(null)).toBe(false);
    expect(isReservationId("6f1c2a3e")).toBe(false);
  });
});
