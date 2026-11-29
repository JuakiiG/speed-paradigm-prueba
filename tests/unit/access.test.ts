import { describe, expect, it } from "vitest";
import { loginDestination, panelDestination } from "../../src/lib/domain/access";

// H3 (TST-01): the access decision is a pure function, so each redirect is tested directly.
describe("panelDestination", () => {
  it("sends a visitor without session to /login, whatever the shop state", () => {
    expect(panelDestination(false, "none")).toBe("login");
    expect(panelDestination(false, "present")).toBe("login");
  });

  it("sends a signed-in user without shop to the creation form", () => {
    expect(panelDestination(true, "none")).toBe("create-shop");
  });

  it("sends a signed-in user with a shop to the panel", () => {
    expect(panelDestination(true, "present")).toBe("panel");
  });

  it("does not show the panel when the shop could not be read", () => {
    expect(panelDestination(true, "unreadable")).toBe("unavailable");
  });
});

describe("loginDestination", () => {
  it("sends a signed-in user from /login to the panel", () => {
    expect(loginDestination(true)).toBe("panel");
  });

  it("shows the form to a visitor without session", () => {
    expect(loginDestination(false)).toBe("form");
  });
});
