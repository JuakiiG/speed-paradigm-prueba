"use client";

import { useActionState } from "react";
import type { FormAction } from "../../lib/domain/form-state";

const INPUT_CLASS =
  "w-full rounded-md border border-zinc-300 px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 aria-[invalid=true]:border-red-700";

// Same pattern as LoginForm: the Server Action validates and creates the shop, the client only shows its state.
export function CreateShopForm({ action }: { action: FormAction }) {
  const [state, formAction, pending] = useActionState(action, {});
  const nameError = state.fieldErrors?.name;

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="name" className="text-sm font-medium">
          Nombre de tu tienda
        </label>
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="organization"
          defaultValue={state.values?.name}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? "name-error" : undefined}
          className={INPUT_CLASS}
        />
        {nameError ? (
          <p id="name-error" role="alert" className="text-sm text-red-700">
            {nameError}
          </p>
        ) : null}
      </div>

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
        {pending ? "Creando tienda…" : "Crear tienda"}
      </button>
    </form>
  );
}
