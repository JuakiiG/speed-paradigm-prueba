"use client";

import { useRef } from "react";
import type { PendingReservationDto } from "../../../lib/data/reservations";
import type { FormAction } from "../../../lib/domain/form-state";
import type { Result } from "../../../lib/domain/result";
import { formatMadridDateTime } from "../../../lib/domain/reservation-format";
import { PendingReservations, type PendingRow } from "./pending-reservations";

// The whole "Pendientes" section (T-10, round 4): it owns its id, its heading and the focus that "Cerrar" sends there.
// The page only passes the data. The heading has tabIndex -1 and the app's blue focus outline, with or without rows.
export const ID_SECCION_PENDIENTES = "pendientes";

export function SeccionPendientes({ result, action }: { result: Result<PendingReservationDto[]>; action: FormAction }) {
  const encabezado = useRef<HTMLHeadingElement>(null);

  return (
    <section aria-labelledby={ID_SECCION_PENDIENTES} className="flex flex-col gap-3">
      <h2
        id={ID_SECCION_PENDIENTES}
        ref={encabezado}
        tabIndex={-1}
        className="text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      >
        Pendientes
      </h2>
      {result.ok ? (
        <PendingReservations
          rows={toRows(result.value)}
          action={action}
          enfocarEncabezado={() => encabezado.current?.focus()}
        />
      ) : (
        <p role="alert">{result.message}</p>
      )}
    </section>
  );
}

function toRows(reservations: PendingReservationDto[]): PendingRow[] {
  return reservations.map((reservation) => ({
    id: reservation.id,
    productName: reservation.productName,
    quantity: reservation.quantity,
    expiresLabel: formatMadridDateTime(reservation.expiresAt),
  }));
}
