import { redirect } from "next/navigation";
import { resolvePanelAccess } from "../../../lib/data/access";
import { listConfirmedReservations, type OrderDto } from "../../../lib/data/reservations";
import type { Result } from "../../../lib/domain/result";
import { formatMadridDateTime } from "../../../lib/domain/reservation-format";
import { createReadOnlySupabaseClient } from "../../../lib/supabase/server";

// Decides the access before it reads the orders (same pattern as the panel).
export const instant = false;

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

// An order is a confirmed reservation: its product, its quantity and the day it was confirmed.
function OrderList({ result }: { result: Result<OrderDto[]> }) {
  if (!result.ok) {
    return <p role="alert">{result.message}</p>;
  }
  if (result.value.length === 0) {
    return <p className="text-zinc-600 dark:text-zinc-400">Todavía no hay pedidos. Un pedido es una reserva confirmada.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {result.value.map((order) => (
        <li key={order.id} className="border-b border-zinc-100 pb-2 dark:border-zinc-900">
          <span className="font-medium">{order.productName}</span>
          <span className="text-zinc-600 dark:text-zinc-400">
            {" "}
            · {order.quantity} uds · confirmado el {formatMadridDateTime(order.confirmedAt)}
          </span>
        </li>
      ))}
    </ul>
  );
}
