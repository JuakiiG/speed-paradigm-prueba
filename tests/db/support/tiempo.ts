import { runLocalSql } from "./catalog";

// The only way a test makes a reservation expire (T-04, CLAUDE.md): no client can move the clock.
// It moves created_at and expires_at together, so the check expires_at > created_at still holds.
// Only reservations the calling test has created may be passed here.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function backdateReservations(reservationIds: string[]): Promise<void> {
  if (reservationIds.length === 0 || !reservationIds.every((id) => UUID.test(id))) {
    throw new Error("ids de reserva no válidos para atrasar el tiempo de la prueba");
  }
  const list = reservationIds.map((id) => `'${id}'`).join(", ");
  const result = await runLocalSql(
    "update public.reservations set created_at = created_at - interval '2 days', " +
      `expires_at = expires_at - interval '2 days' where id in (${list});`,
    false,
  );
  if (result.exitCode !== 0) {
    throw new Error("no se pudo atrasar el tiempo de las reservas de la prueba");
  }
}
