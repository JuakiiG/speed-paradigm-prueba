import type { OrderDto } from "../../../lib/data/reservations";
import type { Result } from "../../../lib/domain/result";
import { formatMadridDateTime } from "../../../lib/domain/reservation-format";
import { formatUnits } from "../../../lib/domain/unit-format";

// An order is a confirmed reservation: its product, its quantity and the day it was confirmed.
// Kept apart from the page so the list can be tested; a page file may only export the page itself.
export function OrderList({ result }: { result: Result<OrderDto[]> }) {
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
            · {formatUnits(order.quantity)} · confirmado el {formatMadridDateTime(order.confirmedAt)}
          </span>
        </li>
      ))}
    </ul>
  );
}
