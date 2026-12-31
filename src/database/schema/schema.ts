/**
 * Physical schema for the browser (IndexedDB) implementation.
 *
 * Mirrors the SQLite design from DevDocument.md §8 so the same repository
 * interfaces can later be backed by SQLite on Android (Capacitor SQLite)
 * and Windows (Electron + SQLite).
 */
export const DB_NAME = "medicine-tracker";
export const DB_VERSION = 1;

export const STORE_MEDICINES = "medicines";
export const STORE_SCHEDULES = "medicine_schedules";
export const STORE_INTAKES = "intake_records";
export const STORE_AUDIT = "audit_log";
export const STORE_SETTINGS = "application_settings";

export interface StoreSpec {
  name: string;
  keyPath: string;
  autoIncrement: boolean;
  indexes: Array<{ name: string; keyPath: string | string[]; unique?: boolean }>;
}

export const STORE_SPECS: StoreSpec[] = [
  {
    name: STORE_MEDICINES,
    keyPath: "id",
    autoIncrement: false,
    indexes: [{ name: "by_status", keyPath: "status" }],
  },
  {
    name: STORE_SCHEDULES,
    keyPath: "id",
    autoIncrement: false,
    indexes: [{ name: "by_medicine", keyPath: "medicineId" }],
  },
  {
    name: STORE_INTAKES,
    keyPath: "id",
    autoIncrement: false,
    indexes: [
      // Unique per dose occurrence; SOS records (without occurrenceId) are
      // not indexed and can therefore repeat freely.
      { name: "by_occurrence", keyPath: "occurrenceId", unique: true },
      { name: "by_medicine", keyPath: "medicineId" },
      { name: "by_date", keyPath: "scheduledDate" },
    ],
  },
  {
    name: STORE_AUDIT,
    keyPath: "id",
    autoIncrement: false,
    indexes: [{ name: "by_record", keyPath: "recordId" }],
  },
  {
    name: STORE_SETTINGS,
    keyPath: "key",
    autoIncrement: false,
    indexes: [],
  },
];
