import { listDailyEntries, getDailyEntry } from "@src/db/dailyEntries";
import { DailyEntry, CyclingPartner } from "@src/types";

export type LikelihoodOptions = {
  units: "F" | "C";
  cyclingPartner: CyclingPartner;
  baselineWindowDays: number;
};

export async function computeLikelihoodForDate(
  date: string,
  opts: LikelihoodOptions
): Promise<{
  label: string;
  likelihoodPct: number | null;
  explanation: string;
}> {
  // Keep it simple (MVP): compute from locally available history and return the row for `date`.
  // This also supports backfills because history recomputation is deterministic.
  const entries = await listDailyEntries();
  const series = computeLikelihoodSeries(entries, opts);
  const row = series.find((r) => r.date === date);
  if (row) return row;

  // If there's no row, fall back to “missing temperatures” (e.g., no entry yet).
  const entry = await getDailyEntry(date);
  if (!entry) {
    return {
      label: "—",
      likelihoodPct: null,
      explanation: "No entry for this date yet."
    };
  }
  if (entry.tempA == null || entry.tempB == null) {
    return {
      label: "—",
      likelihoodPct: null,
      explanation: "Enter both temperatures to compute likelihood."
    };
  }
  return {
    label: "Unlikely today",
    likelihoodPct: 20,
    explanation: "Not enough history yet to estimate a baseline."
  };
}

export function computeLikelihoodSeries(
  entries: DailyEntry[],
  opts: LikelihoodOptions
): Array<{
  date: string;
  label: string;
  likelihoodPct: number | null;
  explanation: string;
}> {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));

  const out: Array<{
    date: string;
    label: string;
    likelihoodPct: number | null;
    explanation: string;
  }> = [];

  for (let i = 0; i < sorted.length; i++) {
    const today = sorted[i];
    const todayGap = gap(today, opts.cyclingPartner);

    if (todayGap == null) {
      out.push({
        date: today.date,
        label: "—",
        likelihoodPct: null,
        explanation: "Enter both temperatures to compute likelihood."
      });
      continue;
    }

    const startIdx = startIndexAfterLastBleeding(sorted, i);
    const baselineCandidates: number[] = [];
    for (let j = Math.max(startIdx, 0); j < i; j++) {
      const e = sorted[j];
      if (e.bleeding) continue; // treat bleeding days as non-eligible for baseline
      const g = gap(e, opts.cyclingPartner);
      if (g == null) continue;
      baselineCandidates.push(g);
    }

    const N = clampInt(opts.baselineWindowDays, 7, 21);
    const baseline = baselineCandidates.slice(-N);

    // Require a small minimum history; otherwise provide a useful but conservative result.
    if (baseline.length < Math.min(6, N)) {
      out.push({
        date: today.date,
        label: "Unlikely today",
        likelihoodPct: 20,
        explanation:
          `Not enough history yet (${baseline.length}/${N} baseline days). ` +
          "Add more days to improve accuracy."
      });
      continue;
    }

    const med = median(baseline);
    const madVal = mad(baseline, med);
    const eps = opts.units === "F" ? 0.05 : 0.03;
    const scale = 1.4826 * madVal + eps;
    const z = (todayGap - med) / scale;

    const sustained = sustainedShift(sorted, i, opts.cyclingPartner, med, opts.units);
    const zAdj = z + (sustained ? 0.6 : 0);

    // Map to a probability-like score. Tuned conservatively for MVP.
    const p = sigmoid(1.25 * (zAdj - 1.0));
    const likelihoodPct = clampInt(Math.round(p * 100), 0, 100);

    const label = likelihoodPct >= 60 ? "Likely ovulating today" : "Unlikely today";
    const direction = todayGap >= med ? "higher" : "lower";
    const expl =
      `Temperature gap is ${direction} than your recent baseline ` +
      `(baseline≈${round1(med)}, today≈${round1(todayGap)}).` +
      (sustained ? " This has been sustained over recent days." : "");

    out.push({
      date: today.date,
      label,
      likelihoodPct,
      explanation: expl
    });
  }

  return out;
}

export async function computeLikelihoodSeriesFromDb(
  opts: LikelihoodOptions
): Promise<
  Array<{
    date: string;
    label: string;
    likelihoodPct: number | null;
    explanation: string;
  }>
> {
  const entries = await listDailyEntries();
  return computeLikelihoodSeries(entries, opts);
}

function gap(entry: DailyEntry, cyclingPartner: CyclingPartner): number | null {
  const a = entry.tempA;
  const b = entry.tempB;
  if (a == null || b == null) return null;
  const cycling = cyclingPartner === "A" ? a : b;
  const control = cyclingPartner === "A" ? b : a;
  return cycling - control;
}

function startIndexAfterLastBleeding(entries: DailyEntry[], uptoExclusive: number): number {
  for (let i = uptoExclusive - 1; i >= 0; i--) {
    if (entries[i].bleeding) return i + 1;
  }
  return 0;
}

function sustainedShift(
  entries: DailyEntry[],
  idx: number,
  cyclingPartner: CyclingPartner,
  baselineMedian: number,
  units: "F" | "C"
): boolean {
  const delta = units === "F" ? 0.2 : 0.12;
  let count = 0;
  let considered = 0;
  for (let k = Math.max(0, idx - 2); k <= idx; k++) {
    const g = gap(entries[k], cyclingPartner);
    if (g == null) continue;
    considered++;
    if (g >= baselineMedian + delta) count++;
  }
  // “2 of the last 3 days” (but tolerate missing days)
  return considered >= 2 && count >= 2;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  if (s.length % 2 === 0) return (s[mid - 1] + s[mid]) / 2;
  return s[mid];
}

function mad(xs: number[], med: number): number {
  const dev = xs.map((x) => Math.abs(x - med));
  return median(dev);
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

function clampInt(n: number, lo: number, hi: number): number {
  if (!Number.isFinite(n)) return lo;
  if (n < lo) return lo;
  if (n > hi) return hi;
  return Math.round(n);
}

function round1(n: number): string {
  return (Math.round(n * 10) / 10).toFixed(1);
}


