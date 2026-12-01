import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// T-06 round 3 (H3): the proxy refreshes the session and redirects with the real 307. The Supabase client is replaced
// by a double: `refreshed` makes getUser() write a new cookie, as a token refresh does.
const doubles = vi.hoisted(() => ({
  user: null as { id: string } | null,
  error: null as { message: string } | null,
  refreshed: false,
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: (
    _url: string,
    _key: string,
    options: { cookies: { setAll: (cookies: { name: string; value: string; options: object }[]) => void } },
  ) => ({
    auth: {
      getUser: async () => {
        if (doubles.refreshed) {
          options.cookies.setAll([{ name: "sb-127-auth-token", value: "renovada", options: { path: "/" } }]);
        }
        return { data: { user: doubles.user }, error: doubles.error };
      },
    },
  }),
}));

import { proxy } from "../../src/proxy";

function peticion(path: string, method = "GET"): NextRequest {
  return new NextRequest(`http://localhost:3300${path}`, { method });
}

beforeEach(() => {
  doubles.user = null;
  doubles.error = null;
  doubles.refreshed = false;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "clave-de-prueba-publica";
});

describe("proxy: redirección real antes de pintar la página (T-06 · ronda 3, H3)", () => {
  it.each(["/", "/productos", "/productos/nuevo"])("answers 307 to /login for %s without session", async (path) => {
    const res = await proxy(peticion(path));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3300/login");
  });

  it("answers 307 to the panel for a signed-in visitor on /login", async () => {
    doubles.user = { id: "u-1" };

    const res = await proxy(peticion("/login"));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3300/");
  });

  it("lets /login through for a visitor without session (200, no redirect)", async () => {
    const res = await proxy(peticion("/login"));

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("lets the panel through for a signed-in visitor", async () => {
    doubles.user = { id: "u-1" };

    const res = await proxy(peticion("/productos"));

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("treats an invalid or expired session as no session", async () => {
    doubles.error = { message: "token caducado" };

    const res = await proxy(peticion("/productos"));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3300/login");
  });

  it("keeps the refreshed session cookie on the redirect", async () => {
    doubles.user = { id: "u-1" };
    doubles.refreshed = true;

    const res = await proxy(peticion("/login"));

    expect(res.status).toBe(307);
    expect(res.cookies.get("sb-127-auth-token")?.value).toBe("renovada");
  });

  it("does not redirect a sign-out POST from a visitor without session (the route answers it)", async () => {
    const res = await proxy(peticion("/salir", "POST"));

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });
});
