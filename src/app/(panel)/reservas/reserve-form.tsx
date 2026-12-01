"use client";

import { useActionState } from "react";
import type { FormAction } from "../../../lib/domain/form-state";
import { Field } from "../productos/product-form";
import { useOrigenDelAviso } from "./avisos-de-reservas";

export type ReserveOption = { id: string; label: string };

// The key is made by the page and travels in a hidden field: a double submit repeats the same key, so the database
// makes one reservation. The key policy (T-09, criterion 6): the state carries the key of a call that may have stored
// a reservation, or of a refused field, and the form sends that key again; after a database refusal the state carries
// none, so the page's new key is sent (a refused call stored nothing; RS005 would refuse the old key for ever).
export function ReserveForm({
  action,
  options,
  idempotencyKey,
}: {
  action: FormAction;
  options: ReserveOption[];
  idempotencyKey: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  // Its notices hide while another action of the screen ran last (T-10); the state, and so the key, stays.
  const { visible, marcarComoActivo } = useOrigenDelAviso("reserva");
  const values = state.values ?? {};
  const errors = visible ? (state.fieldErrors ?? {}) : {};
  const message = visible ? state.message : undefined;

  return (
    <form action={formAction} onSubmit={marcarComoActivo} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="idempotencyKey" value={values.idempotencyKey || idempotencyKey} />

      <div className="flex flex-col gap-1">
        <label htmlFor="productId" className="text-sm font-medium">
          Producto
        </label>
        {/* After a refused reservation React resets the form, and a select is then reset to the option it was
            mounted with: React does not update a select's default selection when defaultValue changes. A new key
            mounts the select again with the product that the server sent back. */}
        <select
          key={values.productId ?? ""}
          id="productId"
          name="productId"
          defaultValue={values.productId ?? ""}
          aria-invalid={errors.productId ? true : undefined}
          aria-describedby={errors.productId ? "productId-error" : undefined}
          className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 aria-[invalid=true]:border-red-700 dark:bg-zinc-900"
        >
          <option value="">Elige un producto</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
        {errors.productId ? (
          <p id="productId-error" role="alert" className="text-sm text-red-700">
            {errors.productId}
          </p>
        ) : null}
      </div>

      <Field name="quantity" label="Cantidad" inputMode="numeric" defaultValue={values.quantity} error={errors.quantity} />

      {message ? (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-zinc-900 px-4 py-2 text-base font-medium text-white hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60"
      >
        {pending ? "Reservando…" : "Reservar"}
      </button>
    </form>
  );
}
