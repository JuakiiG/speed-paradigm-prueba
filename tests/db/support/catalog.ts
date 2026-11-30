import { exec } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execAsync = promisify(exec);

export type LocalSqlResult = { exitCode: number; rows: unknown[] };

// The project's own Supabase CLI. `npx` resolves the package on every call, which cost about 2 s of each ~3.3 s call
// (measured on T-07 round 2); the local binary runs the same command in about 1.3 s. The path is resolved from this
// file (tests/db/support), not from the working directory, so it does not depend on where vitest is started.
const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const LOCAL_CLI = join(REPO_ROOT, "node_modules", ".bin", process.platform === "win32" ? "supabase.cmd" : "supabase");

// Runs SQL against the local stack through the Supabase CLI. It is used only for catalog
// checks (pg_proc, pg_constraint) that no client key can see. It never receives user input.
// The SQL goes through a temporary file so quoting is never an issue, and the file is removed afterwards.
export async function runLocalSql(sql: string, readOnly: boolean): Promise<LocalSqlResult> {
  const dir = await mkdtemp(join(tmpdir(), "t02-sql-"));
  try {
    const file = join(dir, "query.sql");
    await writeFile(file, sql, "utf8");
    const flags = readOnly ? "--read-only " : "";
    let stdout: string;
    try {
      ({ stdout } = await execAsync(`"${LOCAL_CLI}" db query ${flags}--output-format json --file "${file}"`, {
        maxBuffer: 10 * 1024 * 1024,
      }));
    } catch (error) {
      // Only the exit code is reported; the CLI output is never shown.
      const code = error instanceof Error && "code" in error && typeof error.code === "number" ? error.code : -1;
      return { exitCode: code, rows: [] };
    }
    return { exitCode: 0, rows: parseRows(stdout) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// A SELECT prints JSON ({ rows: [...] }); a DO block prints plain text and has no rows.
function parseRows(stdout: string): unknown[] {
  const trimmed = stdout.trim();
  if (!trimmed.startsWith("{")) {
    return [];
  }
  const parsed: unknown = JSON.parse(trimmed);
  if (typeof parsed === "object" && parsed !== null && "rows" in parsed && Array.isArray(parsed.rows)) {
    return parsed.rows;
  }
  throw new Error("La salida de «supabase db query» no trae filas en el formato esperado.");
}
