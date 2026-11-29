import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import type { AppSupabaseClient } from "../data/types";
import type { Database } from "./database.types";
import { readSupabaseSettings } from "./env";

// For Server Components and pages. They cannot write cookies, so this client only reads them.
// @supabase/ssr allows leaving setAll out here; src/proxy.ts refreshes the session cookies before a page renders.
export async function createReadOnlySupabaseClient(): Promise<AppSupabaseClient> {
  // Marks the request time before any Auth call: Auth reads Date.now(), which cannot be prerendered.
  await connection();
  const cookieStore = await cookies();
  const { url, publishableKey } = readSupabaseSettings();
  return createServerClient<Database>(url, publishableKey, {
    cookies: { getAll: () => cookieStore.getAll() },
  });
}

// For Server Actions only, where cookies can be written (sign-in, sign-out, token refresh).
// A failed write is not caught here: it reaches the caller, which is the point of this client.
export async function createActionSupabaseClient(): Promise<AppSupabaseClient> {
  await connection();
  const cookieStore = await cookies();
  const { url, publishableKey } = readSupabaseSettings();
  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          cookieStore.set(name, value, options);
        }
      },
    },
  });
}
