import { signOutSession } from "../../lib/data/auth";
import { isSameSiteRequest } from "../../lib/domain/same-site";
import { createActionSupabaseClient } from "../../lib/supabase/server";

// Sign-out is a plain form POST (see the panel header). The browser then loads /login as a new document.
// A Server Action redirect would be a client navigation instead, and the page being left would stay hidden in the DOM.
// 303 makes the browser follow the redirect with GET, although the request was a POST.
// A request from another site is refused before anything else: it must not end the session nor touch cookies.
export async function POST(request: Request): Promise<Response> {
  if (!isSameSiteRequest(request.headers)) {
    return new Response("Petición no permitida", { status: 403 });
  }
  const outcome = await signOutSession(await createActionSupabaseClient());
  if (!outcome.ok) {
    return new Response("No se pudo cerrar la sesión", { status: 500 });
  }
  return new Response(null, { status: 303, headers: { location: "/login" } });
}
