import "server-only";
import type { FormOutcome } from "../domain/form-state";
import type { Result } from "../domain/result";
import { validateShopName } from "../domain/shop-name";
import { failure } from "./failure";
import type { AppSupabaseClient, SessionDto, ShopDto } from "./types";

// Asks the Auth server who the user is (getUser), never trusting the cookie alone.
// Any failure counts as "no session": the caller then sends the user to /login.
export async function getSession(client: AppSupabaseClient): Promise<SessionDto | null> {
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) {
    return null;
  }
  return { userId: data.user.id };
}

// RLS returns only the caller's shop. Without a session the query finds nothing, so the value is null.
export async function getShop(client: AppSupabaseClient): Promise<Result<ShopDto | null>> {
  const { data, error } = await client.from("shops").select("id, name").maybeSingle();
  if (error) {
    return failure(error, "other");
  }
  return { ok: true, value: data };
}

// Runs the create_shop function: one transaction that creates the shop and the membership.
export async function createShop(client: AppSupabaseClient, name: string): Promise<Result<string>> {
  const { data, error } = await client.rpc("create_shop", { shop_name: name });
  if (error) {
    return failure(error, "create-shop");
  }
  return { ok: true, value: data };
}

// The shop form: validates the name on the server first, then creates the shop. Nothing is created on a field error.
export async function createShopFromForm(client: AppSupabaseClient, rawName: unknown): Promise<FormOutcome<string>> {
  const name = validateShopName(rawName);
  if (!name.ok) {
    return { ok: false, fieldErrors: { name: name.message } };
  }
  const created = await createShop(client, name.value);
  if (!created.ok) {
    return { ok: false, fieldErrors: {}, message: created.message };
  }
  return { ok: true, value: created.value };
}
