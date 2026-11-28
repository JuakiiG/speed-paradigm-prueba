import { describe, expect, it } from "vitest";

describe("smoke: unit project", () => {
  it("runs pure logic without network or database", () => {
    expect(1 + 1).toBe(2);
  });
});
