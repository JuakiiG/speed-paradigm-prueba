import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Two projects, one command (`npm test`):
// - unit: pure logic and form components (.tsx ones run in jsdom, see their docblock). No database.
// - db: talks to the LOCAL Supabase stack. Files run one by one so tests that
//   share the database never interleave.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.{ts,tsx}"],
          environment: "node",
          // Fixed host zone for the unit tests (production runs in UTC): a date test must not pass only because
          // the machine that runs it is in the zone the test expects (T-07 H2, TST-01).
          env: { TZ: "UTC" },
        },
      },
      {
        // The data layer starts with `import "server-only"`, which throws outside a Server Component.
        // Tests import it directly, so the guard is replaced by an empty module here.
        resolve: {
          alias: {
            "server-only": fileURLToPath(new URL("./tests/db/support/server-only.ts", import.meta.url)),
          },
        },
        test: {
          name: "db",
          include: ["tests/db/**/*.test.ts"],
          environment: "node",
          fileParallelism: false,
          // Catalog checks go through `supabase db query` (a CLI process, ~3 s each, slower right after a
          // db reset). The slowest measured test takes ~3 s; 10 s leaves room without hiding a hang.
          testTimeout: 10_000,
          globalSetup: ["tests/db/global-setup.ts"],
        },
      },
    ],
  },
});
