"use client";

import { useActionState } from "react";
import type { FormAction } from "../../../lib/domain/form-state";

// One button that confirms or cancels a reservation. The action is bound to the reservation on the server,
// and its refusal (RS008–RS010, already translated) is shown next to the button.
export function DecisionForm({
  action,
  label,
  productName,
}: {
  action: FormAction;
  label: string;
  productName: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className="flex flex-col gap-1">
      <button
        type="submit"
        disabled={pending}
        aria-label={`${label} la reserva de ${productName}`}
        className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800"
      >
        {pending ? "Guardando…" : label}
      </button>
      {state.message ? (
        <p role="alert" className="text-sm text-red-700">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
