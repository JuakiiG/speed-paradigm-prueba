// A quantity of units with its noun: «1 ud» for one, «N uds» for any other amount. Shared by every screen that shows
// a quantity, so the singular is written the same way everywhere (T-11).
export function formatUnits(quantity: number): string {
  return quantity === 1 ? `${quantity} ud` : `${quantity} uds`;
}
