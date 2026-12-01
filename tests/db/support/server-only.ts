// Empty stand-in for the `server-only` package inside the db tests (see vitest.config.mts).
// The real guard only exists to stop client bundles from importing server code; these tests run on Node.
export {};
