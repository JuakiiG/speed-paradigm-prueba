// The notice of a refused confirmation or cancellation names its reservation (T-10). Only the codes that mean "this
// reservation exists and is no longer pending" name it; any other code keeps its generic message.
import { formatUnits } from "./unit-format";

export type Decision = "confirm" | "cancel";

export type NamedReservation = { productName: string; quantity: number };

const NAMED_REASONS = new Map<string, string>([
  ["RS009", "ha caducado"],
  ["RS010", "ya no está pendiente"],
]);

const VERB_BY_DECISION: Record<Decision, string> = { confirm: "confirmar", cancel: "cancelar" };

export function isNamedRefusal(code: string | null | undefined): boolean {
  return code !== null && code !== undefined && NAMED_REASONS.has(code);
}

// Returns null when the code does not name the reservation, so the caller falls back to the generic message.
export function namedRefusalMessage(decision: Decision, code: string | null | undefined, reservation: NamedReservation): string | null {
  const reason = code ? NAMED_REASONS.get(code) : undefined;
  if (!reason) {
    return null;
  }
  return `No se pudo ${VERB_BY_DECISION[decision]} la reserva de ${reservation.productName} (${formatUnits(reservation.quantity)}): ${reason}.`;
}
