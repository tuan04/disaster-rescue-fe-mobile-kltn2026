import type { SQLiteDatabase } from "expo-sqlite";
import { DATABASE_VERSION } from "./constants";
import { INITIAL_SCHEMA_V1 } from "./schema";

export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  try {
    const result = await db.getFirstAsync<{ user_version: number }>(
      "PRAGMA user_version",
    );
    const currentDbVersion = result?.user_version ?? 0;

    if (currentDbVersion > DATABASE_VERSION) return;
    if (currentDbVersion < 1) await db.execAsync(INITIAL_SCHEMA_V1);

    await db.withTransactionAsync(async () => {
      // Some v2 databases still have the v1 table. Check the column before the first mission write.
      const columns = await db.getAllAsync<{ name: string }>(
        "PRAGMA table_info(active_rescue_mission)",
      );
      if (!columns.some((column) => column.name === "campaign_team_id")) {
        await db.execAsync("ALTER TABLE active_rescue_mission ADD COLUMN campaign_team_id TEXT;");
      }
      if (currentDbVersion < DATABASE_VERSION) {
        await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION};`);
      }
    });
  } catch (error) {
    console.error("[SQLite] Database initialization failed:", error);
    throw error;
  }
}
