import type {
  AuditEntry,
  IntakeRecord,
  Medicine,
  MedicineSchedule,
} from "@/types";
import type {
  AuditRepository,
  IntakeRepository,
  MedicineRepository,
  Repositories,
  ScheduleRepository,
  SettingsRepository,
} from "@/database/repositories/types";
import { apiGet, apiPost } from "@/database/cloud/client";

/**
 * Cloud repositories for the Vercel web build: every operation goes through
 * the cookie-protected /api/data serverless endpoint, which queries the
 * mt_* Supabase tables server-side (§2). Domain objects travel as JSON.
 */

const medicineRepository: MedicineRepository = {
  async getAll() {
    const { rows } = await apiGet<{ rows: Medicine[] }>({
      store: "medicines",
      action: "all",
    });
    return rows;
  },
  async get(id) {
    const { row } = await apiGet<{ row: Medicine | null }>({
      store: "medicines",
      action: "get",
      id,
    });
    return row ?? null;
  },
  async put(medicine) {
    await apiPost({ store: "medicines", op: "put", row: medicine });
  },
  async delete(id) {
    await apiPost({ store: "medicines", op: "delete", id });
  },
  async count() {
    const { count } = await apiGet<{ count: number }>({
      store: "medicines",
      action: "count",
    });
    return count;
  },
  async clear() {
    await apiPost({ store: "medicines", op: "clear" });
  },
};

const scheduleRepository: ScheduleRepository = {
  async getAll() {
    const { rows } = await apiGet<{ rows: MedicineSchedule[] }>({
      store: "schedules",
      action: "all",
    });
    return rows;
  },
  async getByMedicine(medicineId) {
    const { rows } = await apiGet<{ rows: MedicineSchedule[] }>({
      store: "schedules",
      action: "byMedicine",
      medicineId,
    });
    return rows;
  },
  async putMany(schedules) {
    await apiPost({ store: "schedules", op: "putMany", rows: schedules });
  },
  async deleteByMedicine(medicineId) {
    await apiPost({ store: "schedules", op: "deleteByMedicine", medicineId });
  },
  async clear() {
    await apiPost({ store: "schedules", op: "clear" });
  },
};

const intakeRepository: IntakeRepository = {
  async get(id) {
    const { row } = await apiGet<{ row: IntakeRecord | null }>({
      store: "intakes",
      action: "get",
      id,
    });
    return row ?? null;
  },
  async getByOccurrence(occurrenceId) {
    const { row } = await apiGet<{ row: IntakeRecord | null }>({
      store: "intakes",
      action: "getByOccurrence",
      occurrenceId,
    });
    return row ?? null;
  },
  async getByDate(date) {
    const { rows } = await apiGet<{ rows: IntakeRecord[] }>({
      store: "intakes",
      action: "byDate",
      date,
    });
    return rows;
  },
  async getByRange(from, to) {
    const { rows } = await apiGet<{ rows: IntakeRecord[] }>({
      store: "intakes",
      action: "byRange",
      from,
      to,
    });
    return rows;
  },
  async getByMedicine(medicineId) {
    const { rows } = await apiGet<{ rows: IntakeRecord[] }>({
      store: "intakes",
      action: "byMedicine",
      medicineId,
    });
    return rows;
  },
  async put(record) {
    await apiPost({ store: "intakes", op: "put", row: record });
  },
  async delete(id) {
    await apiPost({ store: "intakes", op: "delete", id });
  },
  async deleteByMedicine(medicineId) {
    await apiPost({ store: "intakes", op: "deleteByMedicine", medicineId });
  },
  async clear() {
    await apiPost({ store: "intakes", op: "clear" });
  },
};

const auditRepository: AuditRepository = {
  async append(entry) {
    await apiPost({ store: "audit", op: "append", row: entry });
  },
  async getByRecord(recordId) {
    const { rows } = await apiGet<{ rows: AuditEntry[] }>({
      store: "audit",
      action: "byRecord",
      recordId,
    });
    return rows;
  },
  async clear() {
    await apiPost({ store: "audit", op: "clear" });
  },
};

const settingsRepository: SettingsRepository = {
  async get(key) {
    const { value } = await apiGet<{ value: string | null }>({
      store: "settings",
      action: "get",
      key,
    });
    return value ?? undefined;
  },
  async set(key, value) {
    await apiPost({ store: "settings", op: "set", key, value });
  },
  async delete(key) {
    await apiPost({ store: "settings", op: "delete", key });
  },
  async getAll() {
    const { values } = await apiGet<{ values: Record<string, string> }>({
      store: "settings",
      action: "all",
    });
    return values;
  },
  async clear() {
    await apiPost({ store: "settings", op: "clear" });
  },
};

export function createCloudRepositories(): Repositories {
  return {
    medicines: medicineRepository,
    schedules: scheduleRepository,
    intakes: intakeRepository,
    audit: auditRepository,
    settings: settingsRepository,
  };
}
