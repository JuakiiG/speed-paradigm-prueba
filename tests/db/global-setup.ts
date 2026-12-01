import { exec } from "node:child_process";
import { promisify } from "node:util";

// Reads the local Supabase connection data and exposes it to the db tests
// through process.env. Values are never printed, logged or written to disk.
const execAsync = promisify(exec);

const NOT_RUNNING_HINT =
  "arranca Supabase local con `npx supabase start` (requiere Docker) y vuelve a ejecutar las pruebas de base de datos";

type LocalConnection = { API_URL: string; ANON_KEY: string };

// Keeps only the error kind and exit code. The CLI output may contain container details or values.
function describeExecError(error: unknown): string {
  if (!(error instanceof Error)) {
    return "error desconocido";
  }
  if ("code" in error && (typeof error.code === "number" || typeof error.code === "string")) {
    return `${error.name} (código ${String(error.code)})`;
  }
  return error.name;
}

// Narrows an untrusted JSON value to the fields the tests need, without assertions.
function parseLocalConnection(raw: unknown): LocalConnection {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error(`«supabase status» no devolvió un objeto JSON; ${NOT_RUNNING_HINT}`);
  }
  const API_URL = "API_URL" in raw ? raw.API_URL : undefined;
  const ANON_KEY = "ANON_KEY" in raw ? raw.ANON_KEY : undefined;
  if (typeof API_URL !== "string" || API_URL === "" || typeof ANON_KEY !== "string" || ANON_KEY === "") {
    throw new Error(`«supabase status» no trae API_URL y ANON_KEY como texto; ${NOT_RUNNING_HINT}`);
  }
  return { API_URL, ANON_KEY };
}

async function readLocalStatusJson(): Promise<unknown> {
  let stdout: string;
  try {
    // Fixed command string, no user input: exec is safe here and works with npx.cmd on Windows.
    ({ stdout } = await execAsync("npx supabase status -o json", { maxBuffer: 10 * 1024 * 1024 }));
  } catch (error) {
    throw new Error(`«supabase status» falló (${describeExecError(error)}); ${NOT_RUNNING_HINT}`);
  }

  try {
    const parsed: unknown = JSON.parse(stdout);
    return parsed;
  } catch {
    // Only the length is reported: the raw text is never shown.
    throw new Error(`la salida de «supabase status» no es JSON válido (${stdout.length} caracteres); ${NOT_RUNNING_HINT}`);
  }
}

export default async function setup(): Promise<void> {
  const connection = parseLocalConnection(await readLocalStatusJson());

  process.env.SUPABASE_TEST_URL = connection.API_URL;
  // The public (anon) key is the only key tests may use; service_role is never read.
  process.env.SUPABASE_TEST_ANON_KEY = connection.ANON_KEY;
}
