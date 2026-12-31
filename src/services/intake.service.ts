import type {
  AuditEntry,
  DoseOccurrence,
  IntakeRecord,
  IntakeStatus,
  Medicine,
} from "@/types";
import type { Repositories } from "@/database/repositories/types";
import { isoNow } from "@/utils/dates";
import { newId } from "@/utils/id";

/** Domain error carrying a user-safe message. */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export async function loadDosesContext(repos: Repositories) {
  const [medicines, schedules] = await Promise.all([
    repos.medicines.getAll(),
    repos.schedules.getAll(),
  ]);
  return { medicines, schedules };
}

async function upsertIntake(
  repos: Repositories,
  input: {
    existing: IntakeRecord | null;
    medicineId: string;
    scheduleId?: string;
    occurrenceId?: string;
    scheduledDate: string;
    scheduledTime: string;
    status: IntakeStatus;
    actualDatetime?: string;
    source: IntakeRecord["source"];
    notes?: string;
    now: Date;
  },
): Promise<IntakeRecord> {
  const nowIso = isoNow(input.now);
  const previousStatus: AuditEntry["previousStatus"] = input.existing
    ? input.existing.status
    : "none";

  const record: IntakeRecord = {
    id: input.existing?.id ?? newId(),
    occurrenceId: input.occurrenceId ?? input.existing?.occurrenceId,
    medicineId: input.medicineId,
    scheduleId: input.scheduleId ?? input.existing?.scheduleId,
    scheduledDate: input.scheduledDate,
    scheduledTime: input.scheduledTime,
    actualDatetime: input.actualDatetime ?? input.existing?.actualDatetime,
    status: input.status,
    notes: input.notes ?? input.existing?.notes,
    source: input.source,
    createdAt: input.existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  await repos.intakes.put(record);
  await repos.audit.append({
    id: newId(),
    recordId: record.id,
    occurrenceId: record.occurrenceId,
    previousStatus,
    newStatus: record.status,
    changedAt: nowIso,
    note: input.notes,
  });
  return record;
}

export interface TakenOptions {
  /** Record the dose at its scheduled time (taken as prescribed) instead of now. */
  onTime?: boolean;
}

function scheduledIso(dose: DoseOccurrence): string {
  const [h, m] = dose.time.split(":").map((part) => Number.parseInt(part, 10));
  const [y, mo, d] = dose.date.split("-").map((part) => Number.parseInt(part, 10));
  return new Date(y, mo - 1, d, h, m).toISOString();
}

/** Mark a scheduled dose as taken (§7.2). Idempotency guarded. */
export async function recordTaken(
  repos: Repositories,
  dose: DoseOccurrence,
  now: Date = new Date(),
  opts?: TakenOptions,
): Promise<IntakeRecord> {
  if (!dose.occurrenceId || !dose.medicine) {
    throw new DomainError("Cannot record: dose is not scheduled.");
  }
  const existing = await repos.intakes.getByOccurrence(dose.occurrenceId);
  if (existing?.status === "taken") {
    throw new DomainError("This dose is already marked as taken.");
  }
  return upsertIntake(repos, {
    existing,
    medicineId: dose.medicine.id,
    scheduleId: dose.scheduleId,
    occurrenceId: dose.occurrenceId,
    scheduledDate: dose.date,
    scheduledTime: dose.time,
    status: "taken",
    actualDatetime: opts?.onTime ? scheduledIso(dose) : isoNow(now),
    source: "scheduled",
    now,
  });
}

/** Explicitly skip a scheduled dose (patient chose not to take it). */
export async function recordSkipped(
  repos: Repositories,
  dose: DoseOccurrence,
  now: Date = new Date(),
  notes?: string,
): Promise<IntakeRecord> {
  if (!dose.occurrenceId) {
    throw new DomainError("Cannot skip: dose is not scheduled.");
  }
  const existing = await repos.intakes.getByOccurrence(dose.occurrenceId);
  return upsertIntake(repos, {
    existing,
    medicineId: dose.medicine.id,
    scheduleId: dose.scheduleId,
    occurrenceId: dose.occurrenceId,
    scheduledDate: dose.date,
    scheduledTime: dose.time,
    status: "skipped",
    source: "scheduled",
    notes,
    now,
  });
}

/** Confirm a dose as missed (end-of-day review or manual confirmation, §7.3). */
export async function confirmMissed(
  repos: Repositories,
  dose: DoseOccurrence,
  now: Date = new Date(),
): Promise<IntakeRecord> {
  if (!dose.occurrenceId) {
    throw new DomainError("Cannot confirm missed: dose is not scheduled.");
  }
  const existing = await repos.intakes.getByOccurrence(dose.occurrenceId);
  return upsertIntake(repos, {
    existing,
    medicineId: dose.medicine.id,
    scheduleId: dose.scheduleId,
    occurrenceId: dose.occurrenceId,
    scheduledDate: dose.date,
    scheduledTime: dose.time,
    status: "missed",
    source: "scheduled",
    now,
  });
}

/** Record an as-required (SOS) intake - no occurrence, repeats allowed (§5.2). */
export async function recordSosDose(
  repos: Repositories,
  medicine: Medicine,
  now: Date = new Date(),
  notes?: string,
): Promise<IntakeRecord> {
  const record: IntakeRecord = {
    id: newId(),
    medicineId: medicine.id,
    scheduledDate: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
    scheduledTime: "",
    actualDatetime: isoNow(now),
    status: "taken",
    notes,
    source: "sos",
    createdAt: isoNow(now),
    updatedAt: isoNow(now),
  };
  await repos.intakes.put(record);
  return record;
}

/** Correct a historical record; original status preserved in audit (§7.4). */
export async function updateRecordStatus(
  repos: Repositories,
  record: IntakeRecord,
  newStatus: IntakeStatus,
  now: Date = new Date(),
  note?: string,
  opts?: TakenOptions,
): Promise<IntakeRecord> {
  const actualDatetime =
    newStatus === "taken"
      ? opts?.onTime
        ? record.occurrenceId && record.scheduledTime
          ? isoNow(
              new Date(
                Number(record.scheduledDate.slice(0, 4)),
                Number(record.scheduledDate.slice(5, 7)) - 1,
                Number(record.scheduledDate.slice(8, 10)),
                Number(record.scheduledTime.slice(0, 2)),
                Number(record.scheduledTime.slice(3, 5)),
              ),
            )
          : record.actualDatetime ?? isoNow(now)
        : record.actualDatetime ?? isoNow(now)
      : record.actualDatetime;
  const updated: IntakeRecord = {
    ...record,
    status: newStatus,
    actualDatetime,
    notes: note ?? record.notes,
    updatedAt: isoNow(now),
  };
  await repos.intakes.put(updated);
  await repos.audit.append({
    id: newId(),
    recordId: updated.id,
    occurrenceId: updated.occurrenceId,
    previousStatus: record.status,
    newStatus,
    changedAt: isoNow(now),
    note,
  });
  return updated;
}

/**
 * Clear a recorded status entirely - the dose returns to "not recorded".
 * Used when a status was set by accident; the audit log keeps the evidence
 * of what was recorded and that it was cleared (§7.4 - never silent).
 */
export async function clearRecord(
  repos: Repositories,
  record: IntakeRecord,
  now: Date = new Date(),
): Promise<void> {
  await repos.intakes.delete(record.id);
  await repos.audit.append({
    id: newId(),
    recordId: record.id,
    occurrenceId: record.occurrenceId,
    previousStatus: record.status,
    newStatus: "cleared",
    changedAt: isoNow(now),
    note: "Status cleared (accidental entry)",
  });
}

/**
 * Set a dose to a status whether or not a record already exists - used by
 * the dashboard status dialog and the History screen (§7.4, §10).
 */
export async function correctDose(
  repos: Repositories,
  dose: DoseOccurrence,
  status: IntakeStatus,
  now: Date = new Date(),
  note?: string,
  opts?: TakenOptions,
): Promise<IntakeRecord> {
  if (dose.record) {
    return updateRecordStatus(repos, dose.record, status, now, note, opts);
  }
  switch (status) {
    case "taken":
      return recordTaken(repos, dose, now, opts);
    case "skipped":
      return recordSkipped(repos, dose, now, note);
    default:
      return confirmMissed(repos, dose, now);
  }
}
