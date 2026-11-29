import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FormOutcome } from "../../src/lib/domain/form-state";

// H3 (TST-01): the sign-out wrapper goes to /login once the data layer has ended the session, and only then.
const doubles = vi.hoisted(() => ({
  signOutSession: vi.fn<(client: unknown) => Promise<FormOutcome<null>>>(),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string): never => {
    throw new Error(`redirect:${url}`);
  },
}));

vi.mock("next/cache", () => ({
  revalidatePath: () => undefined,
}));

vi.mock("../../src/lib/data/auth", () => ({
  signOutSession: doubles.signOutSession,
}));

vi.mock("../../src/lib/data/session", () => ({
  createShopFromForm: async () => ({ ok: false, fieldErrors: {} }),
  getSession: async () => null,
}));

vi.mock("../../src/lib/supabase/server", () => ({
  createActionSupabaseClient: async () => undefined,
  createReadOnlySupabaseClient: async () => undefined,
}));

import { signOut } from "../../src/app/(panel)/actions";

beforeEach(() => {
  doubles.signOutSession.mockReset();
});

describe("sign-out wrapper (criterion 5)", () => {
  it("redirects to /login after the session has ended", async () => {
    doubles.signOutSession.mockResolvedValueOnce({ ok: true, value: null });

    await expect(signOut()).rejects.toThrow("redirect:/login");
    expect(doubles.signOutSession).toHaveBeenCalledTimes(1);
  });

  it("does not redirect when the session could not be ended: it throws instead", async () => {
    doubles.signOutSession.mockResolvedValueOnce({ ok: false, fieldErrors: {}, message: "error" });

    const outcome = signOut();

    await expect(outcome).rejects.toThrow("No se pudo cerrar la sesión");
    await expect(outcome).rejects.not.toThrow("redirect:");
  });
});
