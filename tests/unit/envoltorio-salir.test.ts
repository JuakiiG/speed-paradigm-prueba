import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FormOutcome } from "../../src/lib/domain/form-state";

// H3 (TST-01) and T-06 criterion 12: sign-out is a plain POST to a route handler, so the browser makes a full
// document navigation to /login (a Server Action redirect is a client navigation that keeps the old page hidden).
const doubles = vi.hoisted(() => ({
  signOutSession: vi.fn<(client: unknown) => Promise<FormOutcome<null>>>(),
}));

vi.mock("../../src/lib/data/auth", () => ({
  signOutSession: doubles.signOutSession,
}));

vi.mock("../../src/lib/supabase/server", () => ({
  createActionSupabaseClient: async () => undefined,
}));

import { POST } from "../../src/app/salir/route";

// A form sent from this site: the browser sends Origin equal to the Host.
function sameSiteRequest(): Request {
  return new Request("http://localhost:3300/salir", {
    method: "POST",
    headers: { origin: "http://localhost:3300", host: "localhost:3300" },
  });
}

beforeEach(() => {
  doubles.signOutSession.mockReset();
});

describe("sign-out route (T-06 · criterio 12)", () => {
  it("answers 303 to /login after the session has ended, so the browser loads /login as a new document", async () => {
    doubles.signOutSession.mockResolvedValueOnce({ ok: true, value: null });

    const response = await POST(sameSiteRequest());

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/login");
    expect(doubles.signOutSession).toHaveBeenCalledTimes(1);
  });

  it("does not redirect when the session could not be ended: it answers 500 with the generic message", async () => {
    doubles.signOutSession.mockResolvedValueOnce({ ok: false, fieldErrors: {}, message: "error" });

    const response = await POST(sameSiteRequest());

    expect(response.status).toBe(500);
    expect(response.headers.get("location")).toBeNull();
    expect(await response.text()).toBe("No se pudo cerrar la sesión");
  });
});
