import { beforeEach, describe, expect, it, vi } from "vitest";

// T-06 round 2 (H1): the read-only client of Server Components must not call cookies(). In next dev, cookies()
// throws an InvariantError when a page renders again after a Server Action without redirect (a form with errors).
// It reads the Cookie header instead. Next's own APIs are replaced here; the real behaviour is measured over HTTP.
const doubles = vi.hoisted(() => ({
  cookiesCalls: 0,
  createServerClient: vi.fn<(url: string, key: string, options: unknown) => unknown>(() => ({})),
  requestHeaders: new Headers(),
}));

vi.mock("server-only", () => ({}));

vi.mock("next/headers", () => ({
  cookies: () => {
    doubles.cookiesCalls += 1;
    throw new Error("cookies() no debe usarse en el cliente de solo lectura");
  },
  headers: async () => doubles.requestHeaders,
}));

vi.mock("next/server", () => ({
  connection: async () => undefined,
}));

vi.mock("@supabase/ssr", async (importOriginal) => {
  const original = await importOriginal<typeof import("@supabase/ssr")>();
  return { ...original, createServerClient: doubles.createServerClient };
});

import { createReadOnlySupabaseClient } from "../../src/lib/supabase/server";

beforeEach(() => {
  doubles.cookiesCalls = 0;
  doubles.createServerClient.mockClear();
  doubles.requestHeaders = new Headers({ cookie: "sb-test-auth-token=valor; otra=1" });
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "clave-de-prueba-publica";
});

describe("cliente de solo lectura (T-06 · H1)", () => {
  it("never calls cookies() while it is being built", async () => {
    await createReadOnlySupabaseClient();

    expect(doubles.cookiesCalls).toBe(0);
  });

  it("gives Supabase the cookies of the request header", async () => {
    await createReadOnlySupabaseClient();

    const options = doubles.createServerClient.mock.calls[0]?.[2] as {
      cookies: { getAll: () => { name: string; value: string }[] };
    };
    expect(options.cookies.getAll()).toEqual([
      { name: "sb-test-auth-token", value: "valor" },
      { name: "otra", value: "1" },
    ]);
  });

  it("gives Supabase no cookies when the request has none", async () => {
    doubles.requestHeaders = new Headers();
    await createReadOnlySupabaseClient();

    const options = doubles.createServerClient.mock.calls[0]?.[2] as {
      cookies: { getAll: () => { name: string; value: string }[] };
    };
    expect(options.cookies.getAll()).toEqual([]);
  });
});
