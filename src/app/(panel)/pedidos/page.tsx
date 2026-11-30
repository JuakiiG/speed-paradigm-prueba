import { redirect } from "next/navigation";
import { resolvePanelAccess } from "../../../lib/data/access";
import { listConfirmedReservations } from "../../../lib/data/reservations";
import { createReadOnlySupabaseClient } from "../../../lib/supabase/server";
import { OrderList } from "./order-list";

// Decides the access before it reads the orders (same pattern as the panel).
export default async function PedidosPage() {
  const client = await createReadOnlySupabaseClient();
  const access = await resolvePanelAccess(client);
  if (access.destination === "login") {
    redirect("/login");
  }
  if (access.destination === "create-shop") {
    redirect("/");
  }
  if (access.destination === "unavailable") {
    return <p role="alert">{access.message}</p>;
  }

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Pedidos</h1>
      <OrderList result={await listConfirmedReservations(client)} />
    </section>
  );
}
