// Euros with the Spanish format (12,50 €, 12.345,67 €). Prices are stored in cents, so the input is never a float.
const EURO_FORMAT = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

export function formatEuros(cents: number): string {
  return EURO_FORMAT.format(cents / 100);
}

// The price as typed in the form (12,50), so an edit starts from what the user would type.
export function formatPriceInput(cents: number): string {
  const euros = Math.trunc(cents / 100);
  const rest = cents % 100;
  return `${euros},${String(rest).padStart(2, "0")}`;
}
