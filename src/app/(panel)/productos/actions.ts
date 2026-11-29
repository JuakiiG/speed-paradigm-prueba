"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createProductFromForm, updateProductFromForm } from "../../../lib/data/products";
import type { FormOutcome, FormState } from "../../../lib/domain/form-state";
import { createActionSupabaseClient } from "../../../lib/supabase/server";

type RefusedOutcome = Extract<FormOutcome<unknown>, { ok: false }>;

// Server Actions: the data layer authenticates, validates and writes; these wrappers only read the form and go on.
export async function createProductAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = readProductValues(formData);
  const outcome = await createProductFromForm(await createActionSupabaseClient(), values);
  if (!outcome.ok) {
    return toFormState(outcome, values);
  }

  revalidatePath("/productos");
  redirect("/productos");
}

// The product id is bound when the page renders the form, so it is not read from the request.
export async function updateProductAction(productId: string, _previous: FormState, formData: FormData): Promise<FormState> {
  const values = readProductValues(formData);
  const outcome = await updateProductFromForm(await createActionSupabaseClient(), productId, values);
  if (!outcome.ok) {
    return toFormState(outcome, values);
  }

  revalidatePath("/productos");
  revalidatePath("/");
  redirect("/productos");
}

function readProductValues(formData: FormData): Record<"name" | "sku" | "price" | "stock" | "threshold", string> {
  return {
    name: readText(formData, "name"),
    sku: readText(formData, "sku"),
    price: readText(formData, "price"),
    stock: readText(formData, "stock"),
    threshold: readText(formData, "threshold"),
  };
}

// Echoes the typed values, so a failed form keeps what the user wrote.
function toFormState(outcome: RefusedOutcome, values: Record<string, string>): FormState {
  return { fieldErrors: outcome.fieldErrors, message: outcome.message, values };
}

function readText(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value : "";
}
