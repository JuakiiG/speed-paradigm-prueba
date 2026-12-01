// Disponible = físico − reservado. Computed here only, so the list, the panel and the tests agree.
export function availableStock(onHand: number, reserved: number): number {
  return onHand - reserved;
}

// Equal to the threshold already counts as low: the warning is "at or under", as the product brief says.
export function isLowStock(onHand: number, reserved: number, threshold: number): boolean {
  return availableStock(onHand, reserved) <= threshold;
}
