import type {
  AuditEntry,
  IntakeRecord,
  Medicine,
  MedicineSchedule,
} from "@/types";
import type { Repositories } from "@/database/repositories/types";

export const TEST_DATE = "2026-12-31";

export function makeMedicine(partial: Partial<Medicine> = {}): Medicine {
  return {
    id: "med-1",
    name: "Valtec",
    form: "tablet",
    frequency: "once_daily",
    status: "active",
    verified: true,
    startDate: "2026-12-01",
    endDate: "2027-01-30",
    createdAt: "2026-12-31T00:00:00.000Z",
    updatedAt: "2026-12-31T00:00:00.000Z",
    ...partial,
  };
}

let scheduleCounter = 0;
export function makeSchedule(
  medicineId: string,
  time: string,
  partial: Partial<MedicineSchedule> = {},
): MedicineSchedule {
  scheduleCounter += 1;
  return {
    id: partial.id ?? `sch-${scheduleCounter}`,
    medicineId,
    time,
    enabled: true,
    ...partial,
  };
}

export function makeRecord(partial: Partial<IntakeRecord> = {}): IntakeRecord {
  return {
    id: partial.id ?? `rec-${Math.random().toString(36).slice(2)}`,
    medicineId: "med-1",
    scheduledDate: TEST_DATE,
    scheduledTime: "08:00",
    status: "taken",
    source: "scheduled",
    createdAt: "2026-12-31T08:05:00.000Z",
    updatedAt: "2026-12-31T08:05:00.000Z",
    ...partial,
  };
}

/** Minimal in-memory Repositories implementation for service tests. */
export function createInMemoryRepos(): Repositories & {
  auditEntries: () => AuditEntry[];
} {
  const medicines = new Map<string, Medicine>();
  const schedules = new Map<string, MedicineSchedule>();
  const intakes = new Map<string, IntakeRecord>();
  const occurrenceIndex = new Map<string, string>();
  const auditLog: AuditEntry[] = [];
  const settings = new Map<string, string>();

  const repos: Repositories = {
    medicines: {
      async getAll() {
        return [...medicines.values()];
      },
      async get(id) {
        return medicines.get(id) ?? null;
      },
      async put(medicine) {
        medicines.set(medicine.id, medicine);
      },
      async delete(id) {
        medicines.delete(id);
      },
      async count() {
        return medicines.size;
      },
      async clear() {
        medicines.clear();
      },
    },
    schedules: {
      async getAll() {
        return [...schedules.values()];
      },
      async getByMedicine(medicineId) {
        return [...schedules.values()].filter((s) => s.medicineId === medicineId);
      },
      async putMany(list) {
        for (const schedule of list) schedules.set(schedule.id, schedule);
      },
      async deleteByMedicine(medicineId) {
        for (const [id, schedule] of [...schedules]) {
          if (schedule.medicineId === medicineId) schedules.delete(id);
        }
      },
      async clear() {
        schedules.clear();
      },
    },
    intakes: {
      async get(id) {
        return intakes.get(id) ?? null;
      },
      async getByOccurrence(occurrenceId) {
        const id = occurrenceIndex.get(occurrenceId);
        return id ? intakes.get(id) ?? null : null;
      },
      async getByDate(date) {
        return [...intakes.values()].filter((r) => r.scheduledDate === date);
      },
      async getByRange(from, to) {
        return [...intakes.values()].filter(
          (r) => r.scheduledDate >= from && r.scheduledDate <= to,
        );
      },
      async getByMedicine(medicineId) {
        return [...intakes.values()].filter((r) => r.medicineId === medicineId);
      },
      async deleteByMedicine(medicineId) {
        for (const [id, record] of [...intakes]) {
          if (record.medicineId === medicineId) {
            intakes.delete(id);
            if (record.occurrenceId) occurrenceIndex.delete(record.occurrenceId);
          }
        }
      },
      async put(record) {
        if (record.occurrenceId) {
          const existingId = occurrenceIndex.get(record.occurrenceId);
          if (existingId && existingId !== record.id) {
            throw new Error("Duplicate intake record for occurrence");
          }
          occurrenceIndex.set(record.occurrenceId, record.id);
        }
        intakes.set(record.id, record);
      },
      async delete(id) {
        const record = intakes.get(id);
        if (record?.occurrenceId) occurrenceIndex.delete(record.occurrenceId);
        intakes.delete(id);
      },
      async clear() {
        intakes.clear();
        occurrenceIndex.clear();
      },
    },
    audit: {
      async append(entry) {
        auditLog.push(entry);
      },
      async getByRecord(recordId) {
        return auditLog.filter((e) => e.recordId === recordId);
      },
      async clear() {
        auditLog.length = 0;
      },
    },
    settings: {
      async get(key) {
        return settings.get(key);
      },
      async set(key, value) {
        settings.set(key, value);
      },
      async delete(key) {
        settings.delete(key);
      },
      async getAll() {
        return Object.fromEntries(settings);
      },
      async clear() {
        settings.clear();
      },
    },
  };

  return { ...repos, auditEntries: () => [...auditLog] };
}
