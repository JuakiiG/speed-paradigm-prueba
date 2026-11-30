import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

// T-08 criteria 1 and 8. Measured over HTTP with `next build` + `next start` (T-08 · criterion 2): with cacheComponents
// on, a native (no JavaScript) submit answers with the validation message only inside the RSC payload, never in the
// visible HTML. With cacheComponents off the message reaches the HTML. partialPrefetching requires cacheComponents
// (Next docs, partialPrefetching), so it is left out. `instant` only works with cacheComponents, so no page exports it.
describe("configuración sin Cache Components (T-08 · criterios 1 y 8)", () => {
  it("turns cacheComponents off", () => {
    expect(nextConfig.cacheComponents).toBe(false);
  });

  it("leaves partialPrefetching unset, since it requires cacheComponents", () => {
    expect(nextConfig.partialPrefetching).toBeUndefined();
  });

  it("exports no `instant` segment config from any file under src/app", () => {
    const withInstant = filesUnder(join(process.cwd(), "src", "app")).filter((file) =>
      /export\s+const\s+instant\b/.test(readFileSync(file, "utf8")),
    );

    expect(withInstant.map((file) => file.slice(process.cwd().length + 1))).toEqual([]);
  });
});

function filesUnder(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return filesUnder(path);
    return /\.(tsx?|jsx?)$/.test(name) ? [path] : [];
  });
}
