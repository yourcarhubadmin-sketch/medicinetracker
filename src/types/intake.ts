import type { Medicine } from "./medicine";

/**
 * Stored statuses for an intake record. "Pending" is intentionally never
 * persisted: a scheduled dose without a record is simply unrecorded, which
 * keeps "no activity" distinguishable from "confirmed missed" (§4.2, §7.3).
 */
export type IntakeStatus = "taken" | "missed" | "skipped";

/** Derived, display-only status shown on cards and history. */
export type DoseDisplayStatus =
  | "pending"
  | "due"
  | "unconfirmed"
  | IntakeStatus;

export const STATUS_LABELS: Record<DoseDisplayStatus, string> = {
  pending: "Pending",
  due: "Due now",
  unconfirmed: "Not recorded",
  taken: "Taken",
  missed: "Missed",
  skipped: "Skipped",
};

export interface IntakeRecord {
  id: string;
  /**
   * Deterministic dose-occurrence identifier (medicine|schedule|date|time)
   * that prevents duplicate records when reminders are rescheduled (§8.6).
   * Undefined for SOS / as-required doses so multiple intakes per day are
   * allowed for the same medicine.
   */
  occurrenceId?: string;
  medicineId: string;
  scheduleId?: string;
  /** Local date of the scheduled dose, "YYYY-MM-DD". */
  scheduledDate: string;
  /** Local time of the scheduled dose, "HH:mm". Empty for SOS. */
  scheduledTime: string;
  /** Actual (recorded) time, ISO. */
  actualDatetime?: string;
  status: IntakeStatus;
  notes?: string;
  source: "scheduled" | "sos" | "manual";
  createdAt: string;
  updatedAt: string;
}

/** Audit trail for corrections to historical records (§7.4). */
export interface AuditEntry {
  id: string;
  recordId: string;
  occurrenceId?: string;
  previousStatus: IntakeStatus | "none";
  newStatus: IntakeStatus | "cleared";
  changedAt: string;
  note?: string;
}

/** A scheduled dose occurrence (or an as-required SOS dose slot). */
export interface DoseOccurrence {
  occurrenceId?: string;
  medicineId: string;
  medicine: Medicine;
  scheduleId?: string;
  date: string; // "YYYY-MM-DD"
  time: string; // "HH:mm"
  doseQuantity?: string;
  isSos: boolean;
  record?: IntakeRecord;
}

export interface DailySummary {
  /** Scheduled non-SOS doses for the day. */
  scheduled: number;
  taken: number;
  missed: number;
  skipped: number;
  pending: number;
  due: number;
  unconfirmed: number;
  /** SOS doses actually recorded today. */
  sosTaken: number;
  /** Completion percentage; null when nothing was scheduled (§15 rule 12). */
  percent: number | null;
}
