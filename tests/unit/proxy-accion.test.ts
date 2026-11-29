import { describe, expect, it } from "vitest";
import { proxyAction } from "../../src/lib/domain/access";

// T-06 round 3 (H3): the proxy redirects before a page starts to render, so the redirect is a real 307 also in
// production (a redirect inside a streamed page answers 200). The decision is a pure function. The pages keep
// their own checks, and the data layer and RLS keep the authorisation.
describe("proxyAction (T-06 · ronda 3, H3)", () => {
  it.each(["/", "/productos", "/productos/nuevo", "/productos/0b6f0e52-8a4d-4c1e-9d3a-2f5b7c8d9e10", "/reservas", "/pedidos"])(
    "sends %s without session to /login",
    (pathname) => {
      expect(proxyAction(pathname, false)).toBe("login");
    },
  );

  it.each(["/", "/productos", "/productos/nuevo", "/reservas", "/pedidos"])("lets %s through with session", (pathname) => {
    expect(proxyAction(pathname, true)).toBe("continue");
  });

  it("sends a signed-in visitor from /login to the panel", () => {
    expect(proxyAction("/login", true)).toBe("panel");
  });

  it("lets /login through without session, so the form is shown", () => {
    expect(proxyAction("/login", false)).toBe("continue");
  });

  it.each(["/salir", "/productosx", "/_next/static/chunk.js", "/favicon.ico"])(
    "does not touch %s, which is not a panel page",
    (pathname) => {
      expect(proxyAction(pathname, false)).toBe("continue");
    },
  );
});
