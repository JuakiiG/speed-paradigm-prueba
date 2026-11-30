import { describe, expect, it } from "vitest";
import { formatMadridDateTime } from "../../src/lib/domain/reservation-format";

// T-07 criterion 4 and the date rule of the task: Spanish format, always Europe/Madrid (production runs in UTC).
describe("formatMadridDateTime (T-07 · fechas)", () => {
  // The unit project runs with TZ=UTC (vitest.config.mts). Without that, a machine in Madrid would pass even if the
  // explicit zone were removed from the formatter (H2, TST-01). Changing process.env.TZ inside the test does not work
  // in the vitest workers, so the zone is fixed in the configuration.
  it("shows the Madrid day and hour of a UTC instant (winter time, UTC+1) whatever the host zone is", () => {
    // 2026-12-01 23:30 UTC is 2 December 00:30 in Madrid: the day must be the Madrid one.
    const text = formatMadridDateTime("2026-12-01T23:30:00Z");
    expect(text).toContain("2 dic 2026");
    expect(text).toContain("0:30");
  });
});
