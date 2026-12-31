import { openAppDatabase } from "@/database/web/idb";
import {
  createAuditRepository,
  createIntakeRepository,
  createMedicineRepository,
  createScheduleRepository,
  createSettingsRepository,
} from "@/database/web/repositories";
import { seedIfEmpty, SETTINGS_KEYS } from "@/database/seed/seed";
import { detectPlatform } from "@/adapters/platform";
import { getElectronFileStore } from "@/database/file-store";
import { openSqliteDatabase } from "@/database/sqlite/repositories";
import { isCloudConfigured } from "@/database/cloud/config";
import { createCloudRepositories } from "@/database/cloud/repositories";
import type { Repositories } from "@/database/repositories/types";

export { SETTINGS_KEYS };

let repositoriesPromise: Promise<Repositories> | null = null;
let flushHook: (() => Promise<void>) | null = null;

/**
 * Open the platform database, run migrations and seed starter data exactly
 * once. Every caller awaits the same singleton promise (§2, §8).
 *
 * Backends:
 * - Cloud web build (VITE_DATA_BACKEND=cloud): Vercel serverless API over
 *   the mt_* Supabase tables, cookie-session protected
 * - Electron desktop: SQLite persisted to the userData folder
 * - Browser / Capacitor Android: IndexedDB
 */
export function getRepositories(): Promise<Repositories> {
  if (repositoriesPromise) return repositoriesPromise;
  repositoriesPromise = (async () => {
    let repos: Repositories;
    if (isCloudConfigured()) {
      // The CloudGate auth screen guarantees a signed-in cookie before this runs.
      repos = createCloudRepositories();
      flushHook = null;
    } else if (detectPlatform() === "electron") {
      const fileStore = getElectronFileStore();
      if (fileStore) {
        const handle = await openSqliteDatabase(fileStore);
        repos = handle.repos;
        flushHook = handle.flush;
      } else {
        repos = await openWebRepositories();
      }
    } else {
      repos = await openWebRepositories();
    }
    await seedIfEmpty(repos);
    return repos;
  })();
  return repositoriesPromise;
}

async function openWebRepositories(): Promise<Repositories> {
  const db = await openAppDatabase();
  return {
    medicines: createMedicineRepository(db),
    schedules: createScheduleRepository(db),
    intakes: createIntakeRepository(db),
    audit: createAuditRepository(db),
    settings: createSettingsRepository(db),
  };
}

/**
 * Flush any pending desktop SQLite writes (call before the app unloads).
 * Resolves immediately on web platforms.
 */
export async function flushPendingWrites(): Promise<void> {
  if (flushHook) await flushHook();
}

/** Test helper. */
export function resetRepositoriesForTests(): void {
  repositoriesPromise = null;
  flushHook = null;
}
