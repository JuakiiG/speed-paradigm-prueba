"use server";

import { redirect } from "next/navigation";
import { signInWithForm } from "../../lib/data/auth";
import type { FormState } from "../../lib/domain/form-state";
import { createActionSupabaseClient } from "../../lib/supabase/server";

// Server Action: the data layer validates and signs in; this wrapper only reads the form and redirects.
export async function signIn(_previous: FormState, formData: FormData): Promise<FormState> {
  const email = readText(formData, "email");
  const password = readText(formData, "password");

  const outcome = await signInWithForm(await createActionSupabaseClient(), { email, password });
  if (!outcome.ok) {
    return { fieldErrors: outcome.fieldErrors, message: outcome.message, values: { email } };
  }

  redirect("/");
}

function readText(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value : "";
}
