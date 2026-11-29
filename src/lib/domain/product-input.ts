import type { FormOutcome } from "./form-state";

// The five fields of the product form, as they arrive from the request (unchecked).
export type ProductValues = Record<"name" | "sku" | "price" | "stock" | "threshold", unknown>;
export type ProductInput = { name: string; sku: string; priceCents: number; stockOnHand: number; lowStockThreshold: number };

// Limits mirror the database: name 1-200 and sku 1-64 characters. Prices go up to 9.999.999,99 €, so the
// cents always fit in an integer column. Quantities are whole numbers up to 999.999 (a reasonable ceiling).
const NAME_MAX_LENGTH = 200;
const SKU_MAX_LENGTH = 64;
const PRICE_PATTERN = /^(\d{1,7})(?:[.,](\d{1,2}))?$/;
const WHOLE_PATTERN = /^\d{1,6}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PRICE_MESSAGE = "Escribe un precio válido, por ejemplo 12,50 (hasta 9.999.999,99 €)";
const STOCK_MESSAGE = "Escribe la cantidad como un número entero entre 0 y 999.999";
const THRESHOLD_MESSAGE = "Escribe el umbral como un número entero entre 0 y 999.999";

// A checked field: `message` is set when the value is refused, and `value` is then a placeholder that is never saved.
type FieldCheck<T> = { value: T; message?: string };

// Checks every field and keeps one message per wrong field, so the user fixes them all at once.
export function validateProductInput(input: ProductValues): FormOutcome<ProductInput> {
  // Keys are the form field names, which are also the keys of the error messages.
  const checks = {
    name: checkText(input.name, NAME_MAX_LENGTH, "Escribe el nombre del producto", "El nombre no puede tener más de 200 caracteres"),
    sku: checkText(input.sku, SKU_MAX_LENGTH, "Escribe el SKU del producto", "El SKU no puede tener más de 64 caracteres"),
    price: checkPrice(input.price),
    stock: checkWhole(input.stock, STOCK_MESSAGE),
    threshold: checkWhole(input.threshold, THRESHOLD_MESSAGE),
  };

  const fieldErrors: Record<string, string> = {};
  for (const [field, check] of Object.entries(checks)) {
    if (check.message) {
      fieldErrors[field] = check.message;
    }
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }
  return {
    ok: true,
    value: {
      name: checks.name.value,
      sku: checks.sku.value,
      priceCents: checks.price.value,
      stockOnHand: checks.stock.value,
      lowStockThreshold: checks.threshold.value,
    },
  };
}

// The product id travels in the address and in the bound action: only a well-formed UUID is ever used.
export function isProductId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

// Non-text values count as empty: the form never sends anything else.
function readText(raw: unknown): string {
  return typeof raw === "string" ? raw.trim() : "";
}

function checkText(raw: unknown, maxLength: number, emptyMessage: string, tooLongMessage: string): FieldCheck<string> {
  const text = readText(raw);
  if (text.length === 0) {
    return { value: "", message: emptyMessage };
  }
  // Counted in code points, as the database does with char_length.
  if (Array.from(text).length > maxLength) {
    return { value: text, message: tooLongMessage };
  }
  return { value: text };
}

// "12,50", "12.5" or "12": euros with at most two decimals. Thousands separators, signs and exponents are refused.
function checkPrice(raw: unknown): FieldCheck<number> {
  const match = PRICE_PATTERN.exec(readText(raw));
  if (!match) {
    return { value: 0, message: PRICE_MESSAGE };
  }
  const euros = Number(match[1]);
  const cents = Number((match[2] ?? "").padEnd(2, "0"));
  return { value: euros * 100 + cents };
}

function checkWhole(raw: unknown, message: string): FieldCheck<number> {
  const text = readText(raw);
  if (!WHOLE_PATTERN.test(text)) {
    return { value: 0, message };
  }
  return { value: Number(text) };
}
