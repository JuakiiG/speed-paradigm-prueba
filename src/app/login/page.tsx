import { redirect } from "next/navigation";
import { resolveLoginAccess } from "../../lib/data/access";
import { createReadOnlySupabaseClient } from "../../lib/supabase/server";
import { signIn } from "./actions";
import { LoginForm } from "./login-form";

// Blocks on the server so a signed-in user gets a real redirect (307) to the panel. There is no loading.tsx
// for this route: a loading file would be sent before the decision and turn the redirect into a streamed one.
export const instant = false;

export default async function LoginPage() {
  if ((await resolveLoginAccess(await createReadOnlySupabaseClient())) === "panel") {
    redirect("/");
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-6 px-4 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Entrar</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          Reservas y stock es la herramienta para gestionar los productos, el stock y las reservas de tu tienda.
        </p>
      </header>
      <LoginForm action={signIn} />
    </main>
  );
}
