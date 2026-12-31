import {
  STORE_AUDIT,
  STORE_INTAKES,
  STORE_MEDICINES,
  STORE_SCHEDULES,
  STORE_SETTINGS,
} from "@/database/schema/schema";
import { reqAsPromise, withStore } from "@/database/web/idb";
import type { AuditEntry, IntakeRecord, Medicine, MedicineSchedule } from "@/types";
import type {
  AuditRepository,
  IntakeRepository,
  MedicineRepository,
  ScheduleRepository,
  SettingsRepository,
} from "@/database/repositories/types";

export function createMedicineRepository(db: IDBDatabase): MedicineRepository {
  return {
    async getAll() {
      return withStore(db, STORE_MEDICINES, "readonly", (store) =>
        reqAsPromise(store.getAll()),
      );
    },
    async get(id) {
      const value = await withStore(db, STORE_MEDICINES, "readonly", (store) =>
        reqAsPromise(store.get(id) as IDBRequest<Medicine | undefined>),
      );
      return value ?? null;
    },
    async put(medicine) {
      await withStore(db, STORE_MEDICINES, "readwrite", (store) =>
        reqAsPromise(store.put(medicine)),
      );
    },
    async delete(id) {
      await withStore(db, STORE_MEDICINES, "readwrite", (store) =>
        reqAsPromise(store.delete(id)),
      );
    },
    async count() {
      return withStore(db, STORE_MEDICINES, "readonly", (store) =>
        reqAsPromise(store.count()),
      );
    },
    async clear() {
      await withStore(db, STORE_MEDICINES, "readwrite", (store) =>
        reqAsPromise(store.clear()),
      );
    },
  };
}

export function createScheduleRepository(db: IDBDatabase): ScheduleRepository {
  return {
    async getAll() {
      return withStore(db, STORE_SCHEDULES, "readonly", (store) =>
        reqAsPromise(store.getAll()),
      );
    },
    async getByMedicine(medicineId) {
      return withStore(db, STORE_SCHEDULES, "readonly", (store) =>
        reqAsPromise(
          store.index("by_medicine").getAll(medicineId) as IDBRequest<
            MedicineSchedule[]
          >,
        ),
      );
    },
    async putMany(schedules) {
      await withStore(db, STORE_SCHEDULES, "readwrite", async (store) => {
        for (const schedule of schedules) {
          store.put(schedule);
        }
        await Promise.resolve();
      });
    },
    async deleteByMedicine(medicineId) {
      await withStore(db, STORE_SCHEDULES, "readwrite", async (store) => {
        const existing = await reqAsPromise(
          store.index("by_medicine").getAll(medicineId) as IDBRequest<
            MedicineSchedule[]
          >,
        );
        for (const schedule of existing) {
          store.delete(schedule.id);
        }
        await Promise.resolve();
      });
    },
    async clear() {
      await withStore(db, STORE_SCHEDULES, "readwrite", (store) =>
        reqAsPromise(store.clear()),
      );
    },
  };
}

export function createIntakeRepository(db: IDBDatabase): IntakeRepository {
  return {
    async get(id) {
      const value = await withStore(db, STORE_INTAKES, "readonly", (store) =>
        reqAsPromise(store.get(id) as IDBRequest<IntakeRecord | undefined>),
      );
      return value ?? null;
    },
    async getByOccurrence(occurrenceId) {
      const value = await withStore(db, STORE_INTAKES, "readonly", (store) =>
        reqAsPromise(
          store.index("by_occurrence").get(occurrenceId) as IDBRequest<
            IntakeRecord | undefined
          >,
        ),
      );
      return value ?? null;
    },
    async getByDate(date) {
      return withStore(db, STORE_INTAKES, "readonly", (store) =>
        reqAsPromise(
          store.index("by_date").getAll(date) as IDBRequest<IntakeRecord[]>,
        ),
      );
    },
    async getByRange(from, to) {
      return withStore(db, STORE_INTAKES, "readonly", (store) =>
        reqAsPromise(
          store
            .index("by_date")
            .getAll(IDBKeyRange.bound(from, to)) as IDBRequest<IntakeRecord[]>,
        ),
      );
    },
    async getByMedicine(medicineId) {
      return withStore(db, STORE_INTAKES, "readonly", (store) =>
        reqAsPromise(
          store.index("by_medicine").getAll(medicineId) as IDBRequest<
            IntakeRecord[]
          >,
        ),
      );
    },
    async deleteByMedicine(medicineId) {
      await withStore(db, STORE_INTAKES, "readwrite", async (store) => {
        const existing = await reqAsPromise(
          store.index("by_medicine").getAll(medicineId) as IDBRequest<
            IntakeRecord[]
          >,
        );
        for (const record of existing) {
          store.delete(record.id);
        }
        await Promise.resolve();
      });
    },
    async put(record) {
      await withStore(db, STORE_INTAKES, "readwrite", (store) =>
        reqAsPromise(store.put(record)),
      );
    },
    async delete(id) {
      await withStore(db, STORE_INTAKES, "readwrite", (store) =>
        reqAsPromise(store.delete(id)),
      );
    },
    async clear() {
      await withStore(db, STORE_INTAKES, "readwrite", (store) =>
        reqAsPromise(store.clear()),
      );
    },
  };
}

export function createAuditRepository(db: IDBDatabase): AuditRepository {
  return {
    async append(entry) {
      await withStore(db, STORE_AUDIT, "readwrite", (store) =>
        reqAsPromise(store.put(entry)),
      );
    },
    async getByRecord(recordId) {
      const entries = await withStore(db, STORE_AUDIT, "readonly", (store) =>
        reqAsPromise(
          store.index("by_record").getAll(recordId) as IDBRequest<AuditEntry[]>,
        ),
      );
      return entries.sort((a, b) => a.changedAt.localeCompare(b.changedAt));
    },
    async clear() {
      await withStore(db, STORE_AUDIT, "readwrite", (store) =>
        reqAsPromise(store.clear()),
      );
    },
  };
}

export function createSettingsRepository(db: IDBDatabase): SettingsRepository {
  interface SettingRow {
    key: string;
    value: string;
  }
  return {
    async get(key) {
      const row = await withStore(db, STORE_SETTINGS, "readonly", (store) =>
        reqAsPromise(store.get(key) as IDBRequest<SettingRow | undefined>),
      );
      return row?.value;
    },
    async set(key, value) {
      await withStore(db, STORE_SETTINGS, "readwrite", (store) =>
        reqAsPromise(store.put({ key, value })),
      );
    },
    async delete(key) {
      await withStore(db, STORE_SETTINGS, "readwrite", (store) =>
        reqAsPromise(store.delete(key)),
      );
    },
    async getAll() {
      const rows = await withStore(db, STORE_SETTINGS, "readonly", (store) =>
        reqAsPromise(store.getAll() as IDBRequest<SettingRow[]>),
      );
      return Object.fromEntries(rows.map((row) => [row.key, row.value]));
    },
    async clear() {
      await withStore(db, STORE_SETTINGS, "readwrite", (store) =>
        reqAsPromise(store.clear()),
      );
    },
  };
}

/** Convenience settings helper storing JSON values. */
export function createJsonSettings(repo: SettingsRepository) {
  return {
    async get<T>(key: string, fallback: T): Promise<T> {
      const raw = await repo.get(key);
      if (raw === undefined) return fallback;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    },
    async set<T>(key: string, value: T): Promise<void> {
      await repo.set(key, JSON.stringify(value));
    },
  };
}
