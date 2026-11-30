"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  cancelReservationFromForm,
  confirmReservationFromForm,
  reserveStockFromForm,
} from "../../../lib/data/reservations";
import type { FormState } from "../../../lib/domain/form-state";
import type { Result } from "../../../lib/domain/result";
import { createActionSupabaseClient } from "../../../lib/supabase/server";

// Server Actions: the data layer checks the session and the input, then writes; these wrappers only read the form.
// A reservation that is accepted goes back to the page, which then makes a new key (the form is rendered again).
export async function reserveStockAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = {
    productId: formData.get("productId"),
    quantity: formData.get("quantity"),
    idempotencyKey: formData.get("idempotencyKey"),
  };
  const outcome = await reserveStockFromForm(await createActionSupabaseClient(), values);
  if (!outcome.ok) {
    // Three kinds of refusal, each with its own key policy (criterion 6 of T-09):
    // - field error: nothing reached the database; the key is echoed back, so the next submit keeps it.
    // - unknown result: the call may have stored the reservation; the key is echoed back, so a retry gets that
    //   reservation and does not take the stock twice.
    // - database refusal (no stock, product gone, key reused): stored nothing; no key is echoed, so the page's new key
    //   is used next. A refusal of the database refreshes the stock views (the selector may show a stale number).
    const fieldRefused = Object.keys(outcome.fieldErrors).length > 0;
    const keyStaysWithRetry = fieldRefused || outcome.resultUnknown === true;
    if (!fieldRefused) {
      revalidateStock();
    }
    return {
      fieldErrors: outcome.fieldErrors,
      message: outcome.message,
      values: {
        productId: readText(formData, "productId"),
        quantity: readText(formData, "quantity"),
        ...(keyStaysWithRetry ? { idempotencyKey: readText(formData, "idempotencyKey") } : {}),
      },
    };
  }

  revalidateStock();
  redirect("/reservas");
}

// One action for both buttons of every pending reservation. The id and the decision come from the form (a hidden
// field and the button that was pressed), so the state lives in the list and a refusal stays visible even when its
// reservation leaves the list. The data layer checks the id, the session and the shop (RLS), not this wrapper.
const UNKNOWN_DECISION_MESSAGE = "No se pudo registrar la decisión. Vuelve a intentarlo.";

export async function decideReservationAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const reservationId = formData.get("reservationId");
  const decision = formData.get("decision");
  if (decision !== "confirm" && decision !== "cancel") {
    return { message: UNKNOWN_DECISION_MESSAGE };
  }

  const client = await createActionSupabaseClient();
  const outcome =
    decision === "confirm"
      ? await confirmReservationFromForm(client, reservationId)
      : await cancelReservationFromForm(client, reservationId);
  return finishDecision(outcome);
}

// A refusal (reservation no longer pending, expired, or unknown) is a state the list must show: the row leaves and
// the selector gets the real available number. It is refreshed with the message, so the refusal stays visible (T-09).
function finishDecision(outcome: Result<null>): FormState {
  revalidateStock();
  if (!outcome.ok) {
    return { message: outcome.message };
  }
  revalidatePath("/pedidos");
  return {};
}

// Reservations move the available stock, so the panel and the product list show the new numbers too.
function revalidateStock(): void {
  revalidatePath("/reservas");
  revalidatePath("/productos");
  revalidatePath("/");
}

function readText(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value : "";
}
