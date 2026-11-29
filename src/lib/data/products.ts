import "server-only";
import { PRODUCT_NOT_FOUND_MESSAGE, SIGN_IN_REQUIRED_MESSAGE } from "../domain/data-errors";
import type { FormOutcome } from "../domain/form-state";
import { isProductId, validateProductInput, type ProductValues } from "../domain/product-input";
import type { Result } from "../domain/result";
import { failure } from "./failure";
import { getSession, getShop } from "./session";
import type { AppSupabaseClient } from "./types";

// Minimal product shape for the UI: never the whole row (no timestamps, no shop id).
export type ProductDto = {
  id: string;
  name: string;
  sku: string;
  priceCents: number;
  stockOnHand: number;
  stockReserved: number;
  lowStockThreshold: number;
};

type ProductRow = {
  id: string;
  name: string;
  sku: string;
  price_cents: number;
  stock_on_hand: number;
  stock_reserved: number;
  low_stock_threshold: number;
};

const NO_SHOP_MESSAGE = "Crea tu tienda antes de añadir productos";

// Every function starts with the session check, so a visitor without session gets the same answer on every path.
// RLS then limits each query to the caller's shop; a product of another shop is simply not found.
export async function listProducts(client: AppSupabaseClient): Promise<Result<ProductDto[]>> {
  if (!(await getSession(client))) {
    return { ok: false, message: SIGN_IN_REQUIRED_MESSAGE };
  }
  const { data, error } = await client
    .from("products")
    .select("id, name, sku, price_cents, stock_on_hand, stock_reserved, low_stock_threshold")
    .order("name", { ascending: true });
  if (error) {
    return failure(error, "product");
  }
  return { ok: true, value: data.map(toProductDto) };
}

export async function getProduct(client: AppSupabaseClient, productId: string): Promise<Result<ProductDto | null>> {
  if (!(await getSession(client))) {
    return { ok: false, message: SIGN_IN_REQUIRED_MESSAGE };
  }
  if (!isProductId(productId)) {
    return { ok: true, value: null };
  }
  const { data, error } = await client
    .from("products")
    .select("id, name, sku, price_cents, stock_on_hand, stock_reserved, low_stock_threshold")
    .eq("id", productId)
    .maybeSingle();
  if (error) {
    return failure(error, "product");
  }
  return { ok: true, value: data ? toProductDto(data) : null };
}

// Validates first, then takes the shop from RLS (never from the form), then inserts. Nothing is written on a field error.
export async function createProductFromForm(client: AppSupabaseClient, values: ProductValues): Promise<FormOutcome<string>> {
  if (!(await getSession(client))) {
    return refuse(SIGN_IN_REQUIRED_MESSAGE);
  }
  const checked = validateProductInput(values);
  if (!checked.ok) {
    return checked;
  }
  const shop = await getShop(client);
  if (!shop.ok) {
    return refuse(shop.message);
  }
  if (!shop.value) {
    return refuse(NO_SHOP_MESSAGE);
  }

  const { data, error } = await client
    .from("products")
    .insert({
      shop_id: shop.value.id,
      name: checked.value.name,
      sku: checked.value.sku,
      price_cents: checked.value.priceCents,
      stock_on_hand: checked.value.stockOnHand,
      low_stock_threshold: checked.value.lowStockThreshold,
    })
    .select("id")
    .single();
  if (error) {
    return refuse(failure(error, "product").message);
  }
  return { ok: true, value: data.id };
}

// Same order as the creation. A product of another shop matches no row, so the answer is "not found", not "forbidden".
export async function updateProductFromForm(
  client: AppSupabaseClient,
  productId: string,
  values: ProductValues,
): Promise<FormOutcome<null>> {
  if (!(await getSession(client))) {
    return refuse(SIGN_IN_REQUIRED_MESSAGE);
  }
  const checked = validateProductInput(values);
  if (!checked.ok) {
    return checked;
  }
  if (!isProductId(productId)) {
    return refuse(PRODUCT_NOT_FOUND_MESSAGE);
  }

  // stock_reserved is not in the update grant: only the reservation functions move it.
  const { data, error } = await client
    .from("products")
    .update({
      name: checked.value.name,
      sku: checked.value.sku,
      price_cents: checked.value.priceCents,
      stock_on_hand: checked.value.stockOnHand,
      low_stock_threshold: checked.value.lowStockThreshold,
      updated_at: new Date().toISOString(),
    })
    .eq("id", productId)
    .select("id");
  if (error) {
    return refuse(failure(error, "product").message);
  }
  if (data.length === 0) {
    return refuse(PRODUCT_NOT_FOUND_MESSAGE);
  }
  return { ok: true, value: null };
}

// A refusal without field errors: the message is the whole answer.
function refuse(message: string): { ok: false; fieldErrors: Record<string, string>; message: string } {
  return { ok: false, fieldErrors: {}, message };
}

function toProductDto(row: ProductRow): ProductDto {
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    priceCents: row.price_cents,
    stockOnHand: row.stock_on_hand,
    stockReserved: row.stock_reserved,
    lowStockThreshold: row.low_stock_threshold,
  };
}
