"use client";

import { useActionState } from "react";
import type { FormAction } from "../../../lib/domain/form-state";

export type ProductFormValues = { name: string; sku: string; price: string; stock: string; threshold: string };

const EMPTY_VALUES: ProductFormValues = { name: "", sku: "", price: "", stock: "", threshold: "" };

// Same pattern as the login form: the Server Action validates and writes, the client only shows the state.
// `initialValues` fills the form of an existing product; after a failed submit the typed values win.
export function ProductForm({
  action,
  submitLabel,
  initialValues = EMPTY_VALUES,
}: {
  action: FormAction;
  submitLabel: string;
  initialValues?: ProductFormValues;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const values: Partial<ProductFormValues> = state.values ?? initialValues;
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      <Field name="name" label="Nombre" defaultValue={values.name} error={errors.name} />
      <Field name="sku" label="SKU" defaultValue={values.sku} error={errors.sku} />
      <Field name="price" label="Precio (€)" inputMode="decimal" defaultValue={values.price} error={errors.price} />
      <Field name="stock" label="Stock físico" inputMode="numeric" defaultValue={values.stock} error={errors.stock} />
      <Field
        name="threshold"
        label="Umbral de stock bajo"
        inputMode="numeric"
        defaultValue={values.threshold}
        error={errors.threshold}
      />

      {state.message ? (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-zinc-900 px-4 py-2 text-base font-medium text-white hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60"
      >
        {pending ? "Guardando…" : submitLabel}
      </button>
    </form>
  );
}

// One labelled input; its error is linked to it and announced. Exported so the reservation form uses the same one (T-07).
export function Field({
  name,
  label,
  defaultValue,
  error,
  inputMode,
}: {
  name: string;
  label: string;
  defaultValue: string | undefined;
  error: string | undefined;
  inputMode?: "decimal" | "numeric";
}) {
  const errorId = `${name}-error`;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type="text"
        inputMode={inputMode}
        defaultValue={defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="w-full rounded-md border border-zinc-300 px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 aria-[invalid=true]:border-red-700"
      />
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
