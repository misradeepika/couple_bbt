import { DailyEntry } from "@src/types";

import { getDb } from "./db";

type DailyEntryRow = {
  date: string;
  tempA: number | null;
  tempB: number | null;
  bleeding: number;
  notes: string | null;
};

export async function upsertDailyEntry(entry: DailyEntry): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.runAsync(
    `
    INSERT INTO daily_entries (date, tempA, tempB, bleeding, notes, createdAt, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(date) DO UPDATE SET
      tempA=excluded.tempA,
      tempB=excluded.tempB,
      bleeding=excluded.bleeding,
      notes=excluded.notes,
      updatedAt=excluded.updatedAt;
  `,
    entry.date,
    entry.tempA,
    entry.tempB,
    entry.bleeding,
    entry.notes,
    now,
    now
  );
}

export async function getDailyEntry(date: string): Promise<DailyEntry | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<DailyEntryRow>(
    "SELECT date, tempA, tempB, bleeding, notes FROM daily_entries WHERE date = ?;",
    date
  );
  if (!row) return null;
  return normalizeRow(row);
}

export async function listDailyEntries(): Promise<DailyEntry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<DailyEntryRow>(
    "SELECT date, tempA, tempB, bleeding, notes FROM daily_entries ORDER BY date ASC;"
  );
  return rows.map(normalizeRow);
}

export async function deleteDailyEntry(date: string): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM daily_entries WHERE date = ?;", date);
}

export async function deleteAllDailyEntries(): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM daily_entries;");
}

export async function markPeriodStart(date: string): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.runAsync(
    `
    INSERT INTO daily_entries (date, tempA, tempB, bleeding, notes, createdAt, updatedAt)
    VALUES (?, NULL, NULL, 1, NULL, ?, ?)
    ON CONFLICT(date) DO UPDATE SET
      bleeding=1,
      updatedAt=excluded.updatedAt;
  `,
    date,
    now,
    now
  );
}

function normalizeRow(r: DailyEntryRow): DailyEntry {
  return {
    date: r.date,
    tempA: r.tempA ?? null,
    tempB: r.tempB ?? null,
    bleeding: (r.bleeding ? 1 : 0) as 0 | 1,
    notes: r.notes ?? null
  };
}


