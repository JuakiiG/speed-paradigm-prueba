"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { signOutSession } from "../../lib/data/auth";
import { createShopFromForm, getSession } from "../../lib/data/session";
import { SIGN_IN_REQUIRED_MESSAGE } from "../../lib/domain/data-errors";
import type { FormState } from "../../lib/domain/form-state";
import { createActionSupabaseClient } from "../../lib/supabase/server";

// Server Action: authenticates on the server first (a direct POST skips the page), then delegates to the data layer.
export async function createShopAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createActionSupabaseClient();
  if (!(await getSession(supabase))) {
    return { message: SIGN_IN_REQUIRED_MESSAGE };
  }

  const rawName = formData.get("name");
  const outcome = await createShopFromForm(supabase, rawName);
  if (!outcome.ok) {
    return {
      fieldErrors: outcome.fieldErrors,
      message: outcome.message,
      values: { name: typeof rawName === "string" ? rawName : "" },
    };
  }

  revalidatePath("/");
  redirect("/");
}

// Server Action: closes the session and goes back to the login page.
export async function signOut(): Promise<void> {
  const outcome = await signOutSession(await createActionSupabaseClient());
  if (!outcome.ok) {
    throw new Error("No se pudo cerrar la sesión");
  }
  redirect("/login");
}
