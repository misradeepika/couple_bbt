import { DailyEntry } from "@src/types";

export function dailyEntriesToCsv(entries: DailyEntry[]): string {
  const header = ["date", "tempA", "tempB", "bleeding", "notes"].join(",");
  const lines = entries.map((e) => {
    const cols = [
      e.date,
      e.tempA == null ? "" : String(e.tempA),
      e.tempB == null ? "" : String(e.tempB),
      String(e.bleeding),
      csvEscape(e.notes ?? "")
    ];
    return cols.join(",");
  });
  return [header, ...lines].join("\n");
}

function csvEscape(s: string): string {
  // Quote if needed; double quotes are escaped as "" per RFC4180-ish behavior.
  if (s.includes('"')) s = s.replaceAll('"', '""');
  if (s.includes(",") || s.includes("\n") || s.includes('"')) return `"${s}"`;
  return s;
}


