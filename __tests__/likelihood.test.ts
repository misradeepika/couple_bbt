import { computeLikelihoodSeries } from "../src/algorithm/likelihood";
import { DailyEntry } from "../src/types";

function e(
  date: string,
  tempA: number | null,
  tempB: number | null,
  bleeding: 0 | 1 = 0
): DailyEntry {
  return { date, tempA, tempB, bleeding, notes: null };
}

describe("computeLikelihoodSeries (MVP)", () => {
  test("returns null likelihood when temps missing", () => {
    const series = computeLikelihoodSeries(
      [e("2026-01-01", 97.6, null)],
      { units: "F", cyclingPartner: "A", baselineWindowDays: 12 }
    );
    expect(series[0].likelihoodPct).toBeNull();
  });

  test("increases likelihood when gap widens and is sustained", () => {
    const entries: DailyEntry[] = [];
    // Pre: gap ~0.2 (A - B)
    for (let d = 1; d <= 14; d++) {
      const day = String(d).padStart(2, "0");
      entries.push(e(`2026-01-${day}`, 97.6 + (d % 2) * 0.05, 97.4 + (d % 2) * 0.05));
    }
    // Shift: gap ~0.6
    entries.push(e("2026-01-15", 98.0, 97.4));
    entries.push(e("2026-01-16", 98.0, 97.4));

    const series = computeLikelihoodSeries(entries, {
      units: "F",
      cyclingPartner: "A",
      baselineWindowDays: 12
    });

    const day14 = series.find((r) => r.date === "2026-01-14")!;
    const day15 = series.find((r) => r.date === "2026-01-15")!;
    const day16 = series.find((r) => r.date === "2026-01-16")!;

    expect(day14.likelihoodPct).not.toBeNull();
    expect(day15.likelihoodPct).not.toBeNull();
    expect(day16.likelihoodPct).not.toBeNull();

    expect((day15.likelihoodPct as number) - (day14.likelihoodPct as number)).toBeGreaterThanOrEqual(20);
    expect(day16.label).toMatch(/Likely|Unlikely/);
  });

  test("bleeding resets baseline window (does not rely on old cycle)", () => {
    const entries: DailyEntry[] = [];
    // Cycle 1
    entries.push(e("2026-01-01", 97.6, 97.4, 1));
    for (let d = 2; d <= 10; d++) {
      const day = String(d).padStart(2, "0");
      entries.push(e(`2026-01-${day}`, 97.6, 97.4));
    }
    // New cycle bleeding
    entries.push(e("2026-02-01", 97.6, 97.4, 1));
    for (let d = 2; d <= 12; d++) {
      const day = String(d).padStart(2, "0");
      entries.push(e(`2026-02-${day}`, 97.6, 97.4));
    }
    // Shift within cycle 2
    entries.push(e("2026-02-13", 98.0, 97.4));
    entries.push(e("2026-02-14", 98.0, 97.4));

    const series = computeLikelihoodSeries(entries, {
      units: "F",
      cyclingPartner: "A",
      baselineWindowDays: 12
    });

    const feb13 = series.find((r) => r.date === "2026-02-13")!;
    expect(feb13.likelihoodPct).not.toBeNull();
  });
});


