import type { StoreSpec } from "@/database/schema/schema";

/**
 * Versioned migrations (§8.6). Each entry upgrades the database from
 * version N-1 to N inside the IndexedDB "upgrade" transaction.
 */
export const MIGRATIONS: Array<{
  version: number;
  description: string;
  upgrade: (db: IDBDatabase, specs: StoreSpec[]) => void;
}> = [
  {
    version: 1,
    description: "Initial schema: medicines, schedules, intakes, audit, settings",
    upgrade: (db: IDBDatabase, specs: StoreSpec[]) => {
      for (const spec of specs) {
        if (db.objectStoreNames.contains(spec.name)) continue;
        const store = db.createObjectStore(spec.name, {
          keyPath: spec.keyPath,
          autoIncrement: spec.autoIncrement,
        });
        for (const index of spec.indexes) {
          store.createIndex(index.name, index.keyPath, {
            unique: index.unique ?? false,
          });
        }
      }
    },
  },
];

export function runMigrations(
  db: IDBDatabase,
  oldVersion: number,
  specs: StoreSpec[],
): void {
  for (const migration of MIGRATIONS) {
    if (migration.version > oldVersion) {
      migration.upgrade(db, specs);
    }
  }
}
