import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FormOutcome } from "../../src/lib/domain/form-state";

// T-06 round 2 decision: POST /salir closes the session only when the request comes from this site, the way
// Next checks Server Actions (Origin against Host or X-Forwarded-Host, data-security.md). A refused request
// answers 403 and touches neither the session nor the cookies.
const doubles = vi.hoisted(() => ({
  signOutSession: vi.fn<(client: unknown) => Promise<FormOutcome<null>>>(),
  createActionSupabaseClient: vi.fn<() => Promise<unknown>>(async () => undefined),
}));

vi.mock("../../src/lib/data/auth", () => ({
  signOutSession: doubles.signOutSession,
}));

vi.mock("../../src/lib/supabase/server", () => ({
  createActionSupabaseClient: doubles.createActionSupabaseClient,
}));

import { POST } from "../../src/app/salir/route";

function salida(headers: Record<string, string>): Request {
  return new Request("http://localhost:3300/salir", { method: "POST", headers });
}

beforeEach(() => {
  doubles.signOutSession.mockReset();
  doubles.signOutSession.mockResolvedValue({ ok: true, value: null });
  doubles.createActionSupabaseClient.mockClear();
});

describe("POST /salir: solo desde el propio sitio (T-06 · ronda 2)", () => {
  it("accepts a form sent from this site (Origin equals Host) and answers 303 to /login", async () => {
    const response = await POST(salida({ origin: "http://localhost:3300", host: "localhost:3300" }));

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/login");
    expect(doubles.signOutSession).toHaveBeenCalledTimes(1);
  });

  it("compares Origin with X-Forwarded-Host when the app runs behind a proxy", async () => {
    const response = await POST(
      salida({ origin: "https://app.example", host: "interno:3000", "x-forwarded-host": "app.example" }),
    );

    expect(response.status).toBe(303);
    expect(doubles.signOutSession).toHaveBeenCalledTimes(1);
  });

  it.each(["https://otro-sitio.example", "http://localhost:3301", "null"])(
    "refuses a form sent from another origin (%s) with 403, without ending the session or touching cookies",
    async (origin) => {
      const response = await POST(salida({ origin, host: "localhost:3300" }));

      expect(response.status).toBe(403);
      expect(response.headers.get("location")).toBeNull();
      expect(doubles.signOutSession).not.toHaveBeenCalled();
      expect(doubles.createActionSupabaseClient).not.toHaveBeenCalled();
    },
  );

  it("refuses a cross-site request that has no Origin header, judged by Sec-Fetch-Site", async () => {
    const response = await POST(salida({ host: "localhost:3300", "sec-fetch-site": "cross-site" }));

    expect(response.status).toBe(403);
    expect(doubles.signOutSession).not.toHaveBeenCalled();
  });

  it("accepts a request without Origin when Sec-Fetch-Site says same-origin", async () => {
    const response = await POST(salida({ host: "localhost:3300", "sec-fetch-site": "same-origin" }));

    expect(response.status).toBe(303);
    expect(doubles.signOutSession).toHaveBeenCalledTimes(1);
  });

  it("refuses a request with neither Origin nor Sec-Fetch-Site: every browser sends Origin on a form POST", async () => {
    const response = await POST(salida({ host: "localhost:3300" }));

    expect(response.status).toBe(403);
    expect(doubles.signOutSession).not.toHaveBeenCalled();
    expect(doubles.createActionSupabaseClient).not.toHaveBeenCalled();
  });
});
