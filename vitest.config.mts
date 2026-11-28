import { defineConfig } from "vitest/config";

// Two projects, one command (`npm test`):
// - unit: pure logic, no network, no database.
// - db: talks to the LOCAL Supabase stack. Files run one by one so tests that
//   share the database never interleave.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts"],
          environment: "node",
        },
      },
      {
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
