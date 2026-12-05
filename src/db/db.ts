import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";

let dbPromise: Promise<SQLiteDatabase> | null = null;

export async function getDb(): Promise<SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await openDatabaseAsync("couplebbt.db");
      await migrate(db);
      return db;
    })();
  }
  return dbPromise;
}

async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.runAsync("PRAGMA foreign_keys = ON;");
  const row = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version;"
  );
  const current = row?.user_version ?? 0;

  // v1: daily_entries table
  if (current < 1) {
    await db.withExclusiveTransactionAsync(async (tx) => {
      await tx.runAsync(`
        CREATE TABLE IF NOT EXISTS daily_entries (
          date TEXT PRIMARY KEY NOT NULL,
          tempA REAL,
          tempB REAL,
          bleeding INTEGER NOT NULL DEFAULT 0,
          notes TEXT,
          createdAt INTEGER NOT NULL,
          updatedAt INTEGER NOT NULL
        );
      `);
      await tx.runAsync(
        "CREATE INDEX IF NOT EXISTS idx_daily_entries_date ON daily_entries(date);"
      );
      await tx.runAsync("PRAGMA user_version = 1;");
    });
  }
}


