import type {
  AuditEntry,
  IntakeRecord,
  Medicine,
  MedicineSchedule,
} from "@/types";

/**
 * Repository interfaces (DevDocument.md §2 architecture). The web build
 * implements these over IndexedDB; Android/Electron will implement the same
 * interfaces over SQLite without touching UI or service code.
 */
export interface MedicineRepository {
  getAll(): Promise<Medicine[]>;
  get(id: string): Promise<Medicine | null>;
  put(medicine: Medicine): Promise<void>;
  delete(id: string): Promise<void>;
  count(): Promise<number>;
  clear(): Promise<void>;
}

export interface ScheduleRepository {
  getAll(): Promise<MedicineSchedule[]>;
  getByMedicine(medicineId: string): Promise<MedicineSchedule[]>;
  putMany(schedules: MedicineSchedule[]): Promise<void>;
  deleteByMedicine(medicineId: string): Promise<void>;
  clear(): Promise<void>;
}

export interface IntakeRepository {
  get(id: string): Promise<IntakeRecord | null>;
  getByOccurrence(occurrenceId: string): Promise<IntakeRecord | null>;
  getByDate(date: string): Promise<IntakeRecord[]>;
  getByRange(from: string, to: string): Promise<IntakeRecord[]>;
  getByMedicine(medicineId: string): Promise<IntakeRecord[]>;
  put(record: IntakeRecord): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByMedicine(medicineId: string): Promise<void>;
  clear(): Promise<void>;
}

export interface AuditRepository {
  append(entry: AuditEntry): Promise<void>;
  getByRecord(recordId: string): Promise<AuditEntry[]>;
  clear(): Promise<void>;
}

export interface SettingsRepository {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  getAll(): Promise<Record<string, string>>;
  clear(): Promise<void>;
}

export interface Repositories {
  medicines: MedicineRepository;
  schedules: ScheduleRepository;
  intakes: IntakeRepository;
  audit: AuditRepository;
  settings: SettingsRepository;
}
