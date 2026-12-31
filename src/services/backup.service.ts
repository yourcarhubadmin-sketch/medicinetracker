import { z } from "zod";
import type { Repositories } from "@/database/repositories/types";
import type {
  AuditEntry,
  IntakeRecord,
  Medicine,
  MedicineSchedule,
} from "@/types";
import { isoNow } from "@/utils/dates";

/**
 * Backup and restore (DevDocument.md §11).
 *
 * - exportJson: full dump (medicines, schedules, intake records, audit,
 *   settings) into a versioned JSON file.
 * - importJson: validate structure + version, then REPLACE current data.
 *   The UI must validate and ask for confirmation before calling (§11).
 * - exportCsv: flat medication-history export (Excel-friendly, UTF-8 BOM).
 */

export const BACKUP_VERSION = 1;

export interface BackupFile {
  version: number;
  exportedAt: string;
  medicines: Medicine[];
  medicine_schedules: MedicineSchedule[];
  intake_records: IntakeRecord[];
  audit_log: AuditEntry[];
  application_settings: Record<string, string>;
}

const backupSchema = z.object({
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.string(),
  medicines: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      form: z.string(),
      frequency: z.string(),
      status: z.string(),
      verified: z.boolean(),
      createdAt: z.string(),
      updatedAt: z.string(),
    }),
  ),
  medicine_schedules: z.array(
    z.object({
      id: z.string(),
      medicineId: z.string(),
      time: z.string(),
      enabled: z.boolean(),
    }),
  ),
  intake_records: z.array(
    z.object({
      id: z.string(),
      medicineId: z.string(),
      scheduledDate: z.string(),
      scheduledTime: z.string(),
      status: z.string(),
      source: z.string(),
      createdAt: z.string(),
      updatedAt: z.string(),
    }),
  ),
  audit_log: z.array(
    z.object({
      id: z.string(),
      recordId: z.string(),
      previousStatus: z.string(),
      newStatus: z.string(),
      changedAt: z.string(),
    }),
  ),
  application_settings: z.record(z.string()),
});

export type BackupValidation =
  | { ok: true; data: BackupFile }
  | { ok: false; error: string };

/** Validate structure and backup version before any import (§11). */
export function validateBackup(raw: unknown): BackupValidation {
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      error: `Not a valid Medicine Tracker backup (expected version ${BACKUP_VERSION}): ${
        issue ? `${issue.path.join(".") || "file"} - ${issue.message}` : "unknown error"
      }`,
    };
  }
  return { ok: true, data: parsed.data as BackupFile };
}

export const backupService = {
  async exportJson(repos: Repositories): Promise<BackupFile> {
    const [medicines, medicine_schedules, intake_records, application_settings, audit_log] =
      await Promise.all([
        repos.medicines.getAll(),
        repos.schedules.getAll(),
        repos.intakes.getByRange("0000-01-01", "9999-12-31"),
        repos.settings.getAll(),
        readAllAudit(repos),
      ]);
    return {
      version: BACKUP_VERSION,
      exportedAt: isoNow(),
      medicines,
      medicine_schedules,
      intake_records,
      audit_log,
      application_settings,
    };
  },

  /**
   * Replace current data with the backup contents. Callers must run
   * validateBackup() and confirm with the user first (§11).
   *
   * Important: we import the ORIGINAL object, not the zod-parsed result -
   * zod strips fields that are not declared in the validation schema, and
   * the schema intentionally only checks the essential structure (a full
   * mirror of the domain model would drift out of sync).
   */
  async importJson(repos: Repositories, backup: BackupFile): Promise<void> {
    const validation = validateBackup(backup);
    if (!validation.ok) throw new Error(validation.error);
    const data = backup;

    // Replace mode: clear every store, then write the backup. IndexedDB has
    // no cross-store transaction, so this is best-effort sequential.
    await Promise.all([
      repos.medicines.clear(),
      repos.schedules.clear(),
      repos.intakes.clear(),
      repos.audit.clear(),
      repos.settings.clear(),
    ]);
    for (const medicine of data.medicines) await repos.medicines.put(medicine);
    await repos.schedules.putMany(data.medicine_schedules);
    for (const record of data.intake_records) await repos.intakes.put(record);
    for (const entry of data.audit_log) await repos.audit.append(entry);
    for (const [key, value] of Object.entries(data.application_settings)) {
      await repos.settings.set(key, value);
    }
  },

  async exportCsv(repos: Repositories): Promise<string> {
    const [records, medicines] = await Promise.all([
      repos.intakes.getByRange("0000-01-01", "9999-12-31"),
      repos.medicines.getAll(),
    ]);
    const byId = new Map(medicines.map((m) => [m.id, m]));
    const rows = records
      .slice()
      .sort((a, b) =>
        a.scheduledDate.localeCompare(b.scheduledDate) ||
        a.scheduledTime.localeCompare(b.scheduledTime),
      )
      .map((record) => {
        const medicine = byId.get(record.medicineId);
        const actual = record.actualDatetime
          ? record.actualDatetime.slice(0, 16).replace("T", " ")
          : "";
        return [
          record.scheduledDate,
          record.scheduledTime || "SOS",
          medicine?.name ?? record.medicineId,
          medicine?.strength ?? "",
          medicine?.doseQuantity ?? "",
          record.status,
          actual,
          record.source,
          record.notes ?? "",
        ];
      });
    const header = [
      "Date",
      "Scheduled time",
      "Medicine",
      "Strength",
      "Dose quantity",
      "Status",
      "Recorded at",
      "Source",
      "Notes",
    ];
    return toCsv([header, ...rows]);
  },
};

async function readAllAudit(repos: Repositories): Promise<AuditEntry[]> {
  // Audit entries are indexed per intake record; scan records and collect.
  const records = await repos.intakes.getByRange("0000-01-01", "9999-12-31");
  const seen = new Set<string>();
  const entries: AuditEntry[] = [];
  for (const record of records) {
    if (seen.has(record.id)) continue;
    seen.add(record.id);
    entries.push(...(await repos.audit.getByRecord(record.id)));
  }
  return entries;
}

function toCsv(rows: string[][]): string {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  // BOM so Excel opens UTF-8 (µg etc.) correctly; CRLF for Excel friendliness.
  return (
    "\ufeff" + rows.map((row) => row.map(escape).join(",")).join("\r\n") + "\r\n"
  );
}
