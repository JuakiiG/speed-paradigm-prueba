import { redirect } from "next/navigation";
import { resolveLoginAccess } from "../../lib/data/access";
import { createReadOnlySupabaseClient } from "../../lib/supabase/server";
import { signIn } from "./actions";
import { LoginForm } from "./login-form";

// Blocks on the server so a signed-in user gets a real redirect to the panel, not a streamed one.
export const instant = false;

export default async function LoginPage() {
  if ((await resolveLoginAccess(await createReadOnlySupabaseClient())) === "panel") {
    redirect("/");
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-6 px-4 py-12">
      <h1 className="text-2xl font-semibold">Entrar</h1>
      <LoginForm action={signIn} />
    </main>
  );
}
