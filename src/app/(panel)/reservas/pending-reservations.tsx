"use client";

import { useActionState } from "react";
import type { FormAction } from "../../../lib/domain/form-state";

export type PendingRow = { id: string; productName: string; quantity: number; expiresLabel: string };

// Confirm and cancel for the pending reservations. The state lives here, not in each row: a refused decision (for
// example "no longer pending") makes its row leave the list, and a message kept in the row would leave with it.
// The Server Action reads the reservation id and the decision from the form, so the same action serves every row.
export function PendingReservations({ rows, action }: { rows: PendingRow[]; action: FormAction }) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <div className="flex flex-col gap-3">
      {state.message ? (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.message}
        </p>
      ) : null}

      {pending ? (
        <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">
          Guardando…
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p className="text-zinc-600 dark:text-zinc-400">No hay reservas pendientes.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-col gap-3 rounded-md border border-zinc-200 p-3 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800"
            >
              <p>
                <span className="font-medium">{row.productName}</span>
                <span className="text-zinc-600 dark:text-zinc-400">
                  {" "}
                  · {row.quantity} uds · caduca el {row.expiresLabel}
                </span>
              </p>
              <form action={formAction} className="flex flex-wrap gap-2">
                <input type="hidden" name="reservationId" value={row.id} />
                <button
                  type="submit"
                  name="decision"
                  value="confirm"
                  disabled={pending}
                  aria-label={`Confirmar la reserva de ${row.productName}`}
                  className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  Confirmar
                </button>
                <button
                  type="submit"
                  name="decision"
                  value="cancel"
                  disabled={pending}
                  aria-label={`Cancelar la reserva de ${row.productName}`}
                  className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  Cancelar
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
