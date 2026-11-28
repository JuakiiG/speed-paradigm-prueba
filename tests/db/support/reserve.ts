import type { Json } from "../../../src/lib/supabase/database.types";
import { requireEnv } from "./fixtures";

// Round 4: reserve_stock takes one unnamed bytea parameter. PostgREST hands it the raw request bytes when the
// client sends Content-Type: application/octet-stream, so no conversion happens before the function. The
// function converts the bytes from UTF-8 and parses the JSON object inside its own exception block.
// The app (T-05) must call it the same way: POST /rest/v1/rpc/reserve_stock, Content-Type
// application/octet-stream, body = the UTF-8 bytes of one JSON object with the three p_ keys.
// supabase-js sends application/json, which PostgREST refuses with PGRST202: the app cannot use rpc()
// as it is and must send this request itself.

export type ReserveOutcome = {
  status: number;
  data: Record<string, unknown> | null;
  error: { code: string; message: string } | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// A reply that is not JSON is reported as its own error, so a leaked plain-text message fails the test
// instead of passing unnoticed.
function parseReply(status: number, text: string): Omit<ReserveOutcome, "status"> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { data: null, error: { code: "NO_JSON", message: text } };
  }
  if (!isRecord(parsed)) {
    return { data: null, error: { code: "NO_OBJECT", message: text } };
  }
  if (status >= 400) {
    return {
      data: null,
      error: { code: String(parsed.code ?? `HTTP${status}`), message: String(parsed.message ?? text) },
    };
  }
  return { data: parsed, error: null };
}

// POSTs the body to /rest/v1/rpc/reserve_stock. `token` null means no user session (anon key).
// A string body is sent as its UTF-8 bytes; a Uint8Array body is sent exactly as given.
export async function postReserve(
  token: string | null,
  body: string | Uint8Array<ArrayBuffer>,
  contentType = "application/octet-stream",
): Promise<ReserveOutcome> {
  const anonKey = requireEnv("SUPABASE_TEST_ANON_KEY");
  const bytes = typeof body === "string" ? new TextEncoder().encode(body) : body;
  const response = await fetch(`${requireEnv("SUPABASE_TEST_URL")}/rest/v1/rpc/reserve_stock`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token ?? anonKey}`,
      "Content-Type": contentType,
    },
    body: bytes,
  });
  const text = await response.text();
  return { status: response.status, ...parseReply(response.status, text) };
}

// The three arguments as the public function reads them, serialised as one JSON object.
export function reserveBody(productId: Json, quantity: Json, key: Json): string {
  return JSON.stringify({ p_product_id: productId, p_quantity: quantity, p_idempotency_key: key });
}
