import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { resolvePanelAccess } from "../../lib/data/access";
import { createReadOnlySupabaseClient } from "../../lib/supabase/server";
import { signOut } from "./actions";

// The session check must finish before any panel content is rendered, so it blocks on the server
// (instant = false) instead of streaming behind a Suspense boundary. The decision itself is in resolvePanelAccess.
export const instant = false;

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const access = await resolvePanelAccess(await createReadOnlySupabaseClient());
  if (access.destination === "login") {
    redirect("/login");
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-6">
      <header className="flex items-center justify-between gap-4">
        <Link href="/" className="font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-blue-700">
          Reservas y stock
        </Link>
        <form action={signOut}>
          <button
            type="submit"
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Salir
          </button>
        </form>
      </header>
      <main>{children}</main>
    </div>
  );
}
