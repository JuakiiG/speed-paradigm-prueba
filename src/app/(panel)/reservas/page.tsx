import Link from "next/link";
import { redirect } from "next/navigation";
import { resolvePanelAccess } from "../../../lib/data/access";
import { listProducts, type ProductDto } from "../../../lib/data/products";
import { listPendingReservations, type PendingReservationDto } from "../../../lib/data/reservations";
import type { Result } from "../../../lib/domain/result";
import { formatMadridDateTime } from "../../../lib/domain/reservation-format";
import { availableStock } from "../../../lib/domain/stock";
import { createReadOnlySupabaseClient } from "../../../lib/supabase/server";
import { cancelReservationAction, confirmReservationAction, reserveStockAction } from "./actions";
import { DecisionForm } from "./decision-form";
import { ReserveForm, type ReserveOption } from "./reserve-form";

// Decides the access before it reads anything (same pattern as the panel). Reading the pending list first also
// releases the expired reservations, so the product list below shows the stock they gave back.
export const instant = false;

export default async function ReservasPage() {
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

  const pending = await listPendingReservations(client);
  const products = await listProducts(client);
  // Made after the request has started (createReadOnlySupabaseClient awaits connection()), so it is new on every visit.
  const idempotencyKey = crypto.randomUUID();

  return (
    <section className="flex flex-col gap-8">
      <h1 className="text-2xl font-semibold">Reservas</h1>

      <section aria-labelledby="nueva-reserva" className="flex max-w-md flex-col gap-3">
        <h2 id="nueva-reserva" className="text-lg font-semibold">
          Nueva reserva
        </h2>
        <NewReservation products={products} idempotencyKey={idempotencyKey} />
      </section>

      <section aria-labelledby="pendientes" className="flex flex-col gap-3">
        <h2 id="pendientes" className="text-lg font-semibold">
          Pendientes
        </h2>
        <PendingList result={pending} />
      </section>
    </section>
  );
}

function NewReservation({ products, idempotencyKey }: { products: Result<ProductDto[]>; idempotencyKey: string }) {
  if (!products.ok) {
    return <p role="alert">{products.message}</p>;
  }
  if (products.value.length === 0) {
    return (
      <div className="flex flex-col gap-2 rounded-md border border-dashed border-zinc-300 p-6 dark:border-zinc-700">
        <p>Antes de reservar, añade un producto.</p>
        <Link href="/productos/nuevo" className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-blue-700">
          Añade el primero
        </Link>
      </div>
    );
  }
  const options: ReserveOption[] = products.value.map((product) => ({
    id: product.id,
    label: `${product.name} (${product.sku}) · disponible ${availableStock(product.stockOnHand, product.stockReserved)}`,
  }));
  return <ReserveForm action={reserveStockAction} options={options} idempotencyKey={idempotencyKey} />;
}

function PendingList({ result }: { result: Result<PendingReservationDto[]> }) {
  if (!result.ok) {
    return <p role="alert">{result.message}</p>;
  }
  if (result.value.length === 0) {
    return <p className="text-zinc-600 dark:text-zinc-400">No hay reservas pendientes.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {result.value.map((reservation) => (
        <li key={reservation.id} className="flex flex-col gap-3 rounded-md border border-zinc-200 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <p>
            <span className="font-medium">{reservation.productName}</span>
            <span className="text-zinc-600 dark:text-zinc-400">
              {" "}
              · {reservation.quantity} uds · caduca el {formatMadridDateTime(reservation.expiresAt)}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <DecisionForm
              action={confirmReservationAction.bind(null, reservation.id)}
              label="Confirmar"
              productName={reservation.productName}
            />
            <DecisionForm
              action={cancelReservationAction.bind(null, reservation.id)}
              label="Cancelar"
              productName={reservation.productName}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
