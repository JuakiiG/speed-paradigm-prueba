import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// T-06 criterion 8 (H5 of T-05): the login route shows no loading state before deciding the access, so
// `loading.tsx` is removed. Its own test (tests/unit/loading.test.tsx) goes with it.
describe("login sin estado de carga (T-06 · criterio 8)", () => {
  it("has no loading.tsx, which would show Cargando… before the redirect decision", () => {
    expect(existsSync(join(process.cwd(), "src", "app", "login", "loading.tsx"))).toBe(false);
  });
});
