import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Reads the values injected by tests/db/global-setup.ts. Fails loudly if absent.
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Falta ${name}: el globalSetup de tests/db no la ha cargado.`);
  }
  return value;
}

export type TestUser = { client: SupabaseClient; userId: string; accessToken: string };

export type TwoShops = {
  alice: TestUser;
  bob: TestUser;
  aliceShopId: string;
  bobShopId: string;
};

// Only the public key is used here; service_role is never read in tests.
// Each client keeps its own session in memory, so users never share one.
export function createAnonClient(): SupabaseClient {
  return createClient(requireEnv("SUPABASE_TEST_URL"), requireEnv("SUPABASE_TEST_ANON_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// Registers a brand-new user with a unique address and a throwaway secret.
export async function signUpUser(): Promise<TestUser> {
  const client = createAnonClient();
  const email = `t02-${randomUUID()}@example.test`;
  const { data, error } = await client.auth.signUp({ email, password: randomUUID() });
  if (error || !data.user || !data.session) {
    throw new Error(`No se pudo registrar el usuario de prueba: ${error?.message ?? "sin usuario o sesión en la respuesta"}`);
  }
  return { client, userId: data.user.id, accessToken: data.session.access_token };
}

// Creates the user's shop through the public API, the same way the app will.
export async function createShopFor(user: TestUser, shopName: string): Promise<string> {
  const { data, error } = await user.client.rpc("create_shop", { shop_name: shopName });
  if (error || typeof data !== "string") {
    throw new Error(`create_shop no devolvió una tienda: ${error?.message ?? "respuesta inesperada"}`);
  }
  return data;
}

// Inserts a product as the given user and returns its id.
export async function insertProduct(
  user: TestUser,
  shopId: string,
  sku: string,
  stockOnHand = 10,
): Promise<string> {
  const { data, error } = await user.client
    .from("products")
    .insert({ shop_id: shopId, name: `Producto ${sku}`, sku, price_cents: 1990, stock_on_hand: stockOnHand })
    .select("id")
    .single();
  if (error || !data) {
    throw new Error(`insertar el producto ${sku} falló en la preparación: ${error?.message ?? "sin fila"}`);
  }
  return String(data.id);
}

// Two users, each in their own shop: the baseline for every isolation check (R3).
export async function setUpTwoShops(): Promise<TwoShops> {
  const alice = await signUpUser();
  const bob = await signUpUser();
  const aliceShopId = await createShopFor(alice, "Tienda de Alicia");
  const bobShopId = await createShopFor(bob, "Tienda de Bob");
  return { alice, bob, aliceShopId, bobShopId };
}
