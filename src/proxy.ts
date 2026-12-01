import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { proxyAction } from "./lib/domain/access";
import type { Database } from "./lib/supabase/database.types";
import { readSupabaseSettings } from "./lib/supabase/env";

// Refreshes the Supabase session cookies and sends a visitor to the right page before it renders: without session
// to /login, and a signed-in visitor from /login to the panel. The redirect is a real 307, also in production (a
// redirect inside a page that is already streaming answers 200). The proxy is the first barrier, not the only one:
// the panel layout, the pages and the data layer (RLS) check the user again on the server.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, publishableKey } = readSupabaseSettings();
  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        // Rebuild the response so it carries the request cookies that were just refreshed.
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });
  // getUser() checks the token with the Auth server and lets the client refresh it through setAll.
  // An error (missing, invalid or expired session) counts as no session.
  const { data, error } = await supabase.auth.getUser();
  const hasSession = error === null && data.user !== null;

  const action = proxyAction(request.nextUrl.pathname, hasSession);
  if (action === "continue") {
    return response;
  }
  const redirect = NextResponse.redirect(new URL(action === "login" ? "/login" : "/", request.url));
  // The redirect must carry the refreshed session cookies, or the browser keeps the old ones.
  for (const cookie of response.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
