import "server-only";
import { createServerClient, parseCookieHeader } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import type { AppSupabaseClient } from "../data/types";
import type { Database } from "./database.types";
import { readSupabaseSettings } from "./env";

// For Server Components and pages. They cannot write cookies, so this client only reads them.
// @supabase/ssr allows leaving setAll out here; src/proxy.ts refreshes the session cookies before a page renders.
// The cookies come from the request headers, not from cookies(): in next dev, cookies() throws an
// InvariantError when a page renders again after a Server Action that did not redirect (a form with errors).
export async function createReadOnlySupabaseClient(): Promise<AppSupabaseClient> {
  // Marks the request time before any Auth call: Auth reads Date.now(), which cannot be prerendered.
  await connection();
  const cookieHeader = (await headers()).get("cookie") ?? "";
  const { url, publishableKey } = readSupabaseSettings();
  return createServerClient<Database>(url, publishableKey, {
    cookies: { getAll: () => parseCookieHeader(cookieHeader) },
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
