// Dates in Spanish, always in Madrid time: the server runs in UTC, so the zone is set here and not left to the host.
const MADRID_DATE_TIME = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatMadridDateTime(iso: string): string {
  return MADRID_DATE_TIME.format(new Date(iso));
}
