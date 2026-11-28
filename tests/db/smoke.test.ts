import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

// Reads the values injected by tests/db/global-setup.ts. Fails loudly if absent.
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Falta ${name}: el globalSetup de tests/db no la ha cargado.`);
  }
  return value;
}

describe("smoke: db project", () => {
  it("signs up a user with a unique email and gets a session", async () => {
    const client = createClient(requireEnv("SUPABASE_TEST_URL"), requireEnv("SUPABASE_TEST_ANON_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Unique address and throwaway secret per run; nothing here is reused by other files.
    const email = `smoke-${randomUUID()}@example.test`;
    const secret = randomUUID();

    const { data, error } = await client.auth.signUp({ email, password: secret });

    expect(error).toBeNull();
    expect(data.session).not.toBeNull();
  });
});
