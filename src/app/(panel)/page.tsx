import Link from "next/link";
import { redirect } from "next/navigation";
import { resolvePanelAccess } from "../../lib/data/access";
import { createReadOnlySupabaseClient } from "../../lib/supabase/server";
import { createShopAction } from "./actions";
import { CreateShopForm } from "./create-shop-form";

// Blocks on the server: the page resolves the access state before it reads any data. The router renders
// a page in parallel with its layout, so the layout check alone does not stop the page's content from streaming.
export const instant = false;

export default async function PanelPage() {
  const access = await resolvePanelAccess(await createReadOnlySupabaseClient());

  if (access.destination === "login") {
    redirect("/login");
  }
  if (access.destination === "unavailable") {
    return <p role="alert">{access.message}</p>;
  }
  if (access.destination === "create-shop") {
    return (
      <section className="flex max-w-sm flex-col gap-4">
        <h1 className="text-2xl font-semibold">Crea tu tienda</h1>
        <p className="text-zinc-700">Dale un nombre para empezar a gestionar productos y reservas.</p>
        <CreateShopForm action={createShopAction} />
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{access.shop.name}</h1>
      <nav aria-label="Secciones" className="flex flex-col gap-2">
        <Link href="/productos" className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-blue-700">
          Productos
        </Link>
        <Link href="/reservas" className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-blue-700">
          Reservas
        </Link>
        <Link href="/pedidos" className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-blue-700">
          Pedidos
        </Link>
      </nav>
    </section>
  );
}
