"use client";

import { useActionState, useState } from "react";
import { flushSync } from "react-dom";
import type { FormAction, FormState } from "../../../lib/domain/form-state";
import { formatUnits } from "../../../lib/domain/unit-format";
import { AvisoCerrable } from "./aviso-cerrable";
import { useOrigenDelAviso } from "./avisos-de-reservas";

export type PendingRow = { id: string; productName: string; quantity: number; expiresLabel: string };

// Confirm and cancel for the pending reservations. The state lives here, not in each row: a refused decision (for
// example "no longer pending") makes its row leave the list, and a message kept in the row would leave with it.
// The Server Action reads the reservation id and the decision from the form, so the same action serves every row.
export function PendingReservations({
  rows,
  action,
  enfocarEncabezado,
}: {
  rows: PendingRow[];
  action: FormAction;
  enfocarEncabezado: () => void;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  // The notice belongs to the decisions: it hides when another action of the screen ran last, and "Cerrar" hides
  // this one state without calling the server (T-10). A new result is a new state object, so it shows again.
  const [cerrado, setCerrado] = useState<FormState | null>(null);
  const { visible, marcarComoActivo } = useOrigenDelAviso("decision");
  const aviso = visible && state !== cerrado ? state.message : undefined;
  // After "Cerrar" the button is removed and the focus would fall to <body>. The DOM is updated first (flushSync), then
  // the focus goes to the section heading, never to an action button: Enter on a focused "Confirmar" would confirm a
  // reservation by mistake (T-10 round 2, criterion 7, corrected).
  function cerrarAviso() {
    flushSync(() => setCerrado(state));
    enfocarEncabezado();
  }

  return (
    <div className="flex flex-col gap-3">
      {aviso ? (
        <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          <AvisoCerrable mensaje={aviso} onCerrar={cerrarAviso} />
        </div>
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
                  · {formatUnits(row.quantity)} · caduca el {row.expiresLabel}
                </span>
              </p>
              <form action={formAction} onSubmit={marcarComoActivo} className="flex flex-wrap gap-2">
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
