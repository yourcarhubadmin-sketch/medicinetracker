import type {
  DailySummary,
  DoseDisplayStatus,
  DoseOccurrence,
  IntakeRecord,
  Medicine,
  MedicineSchedule,
} from "@/types";
import { occurrenceIdFor } from "@/utils/dose";
import { addDaysKey, timeToMinutes } from "@/utils/dates";

/**
 * Pure scheduling domain logic (no database access) so it is fully unit
 * testable and reusable across platform adapters.
 */

export interface TimeBucket {
  id: "morning" | "noon" | "evening" | "night";
  label: string;
  /** Inclusive start, exclusive end in minutes since midnight. */
  startMinutes: number;
  endMinutes: number;
}

export const TIME_BUCKETS: TimeBucket[] = [
  { id: "morning", label: "Morning", startMinutes: 4 * 60, endMinutes: 12 * 60 },
  { id: "noon", label: "Noon", startMinutes: 12 * 60, endMinutes: 16 * 60 },
  { id: "evening", label: "Evening", startMinutes: 16 * 60, endMinutes: 21 * 60 },
  { id: "night", label: "Night", startMinutes: 21 * 60, endMinutes: 28 * 60 },
];

export function bucketForTime(time: string): TimeBucket {
  // Late-night times (00:00-03:59) wrap into the "night" bucket of the
  // previous reference day; all other times compare directly.
  const minutes = timeToMinutes(time);
  const wrapped = minutes < 4 * 60 ? minutes + 24 * 60 : minutes;
  const bucket = TIME_BUCKETS.find(
    (b) => wrapped >= b.startMinutes && wrapped < b.endMinutes,
  );
  return bucket ?? TIME_BUCKETS[0];
}

export function sortBuckets(buckets: Iterable<TimeBucket["id"]>): TimeBucket["id"][] {
  const order = new Map(TIME_BUCKETS.map((b, i) => [b.id, i]));
  return [...buckets].sort(
    (a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0),
  );
}

/**
 * Schedule applicability: an ACTIVE medicine generates doses every day from
 * its start date onwards. The written duration/end date is informational
 * only - doctors frequently continue a medicine beyond the original course,
 * so it keeps appearing until it is paused, discontinued or deleted.
 */
export function isMedicineScheduledOn(medicine: Medicine, date: string): boolean {
  if (medicine.status !== "active") return false;
  if (medicine.startDate && date < medicine.startDate) return false;
  return true;
}

export interface DoseInput {
  medicines: Medicine[];
  schedules: MedicineSchedule[];
  records: IntakeRecord[];
  date: string;
}

/** All scheduled dose occurrences for a date (SOS excluded, §5.2). */
export function getDosesForDate({
  medicines,
  schedules,
  records,
  date,
}: DoseInput): DoseOccurrence[] {
  const activeIds = new Set(
    medicines
      .filter((m) => isMedicineScheduledOn(m, date))
      .map((m) => m.id),
  );
  const schedulesByMedicine = new Map<string, MedicineSchedule[]>();
  for (const schedule of schedules) {
    if (schedule.enabled && activeIds.has(schedule.medicineId)) {
      const list = schedulesByMedicine.get(schedule.medicineId) ?? [];
      list.push(schedule);
      schedulesByMedicine.set(schedule.medicineId, list);
    }
  }

  const recordByOccurrence = new Map<string, IntakeRecord>();
  for (const record of records) {
    if (record.occurrenceId) recordByOccurrence.set(record.occurrenceId, record);
  }

  const doses: DoseOccurrence[] = [];
  for (const medicine of medicines) {
    if (!activeIds.has(medicine.id)) continue;
    const medicineSchedules = schedulesByMedicine.get(medicine.id) ?? [];
    for (const schedule of medicineSchedules) {
      const occurrenceId = occurrenceIdFor(
        medicine.id,
        schedule.id,
        date,
        schedule.time,
      );
      doses.push({
        occurrenceId,
        medicineId: medicine.id,
        medicine,
        scheduleId: schedule.id,
        date,
        time: schedule.time,
        doseQuantity: schedule.doseQuantity ?? medicine.doseQuantity,
        isSos: false,
        record: findRecordFor(records, medicine.id, date, schedule.time, occurrenceId),
      });
    }
  }

  doses.sort((a, b) => a.time.localeCompare(b.time) || a.medicine.name.localeCompare(b.medicine.name));
  return doses;
}

/** Active SOS medicines for a date (no routine occurrences, §5.2). */
export function getSosMedicines(medicines: Medicine[], date: string): Medicine[] {
  return medicines
    .filter((m) => m.status === "active" && m.frequency === "sos")
    .filter((m) => isMedicineScheduledOn(m, date));
}

export interface DisplayStatusInput {
  dose: DoseOccurrence;
  /** Reference datetime used to derive pending/due/unconfirmed. */
  now: Date;
  graceMinutes: number;
}

/**
 * Derived display status. An unrecorded dose becomes "due" inside the grace
 * window and "unconfirmed" afterwards - never automatically "missed" (§7.3).
 */
export function getDisplayStatus({
  dose,
  now,
  graceMinutes,
}: DisplayStatusInput): DoseDisplayStatus {
  if (dose.record) return dose.record.status;
  if (dose.isSos) return "unconfirmed";
  const dateMinutes = timeToMinutes(dose.time);
  const minutes = now.getHours() * 60 + now.getMinutes();
  const isToday = now.getFullYear() === Number(dose.date.slice(0, 4)) &&
    now.getMonth() + 1 === Number(dose.date.slice(5, 7)) &&
    now.getDate() === Number(dose.date.slice(8, 10));
  if (!isToday) return "unconfirmed";
  if (minutes < dateMinutes) return "pending";
  if (minutes < dateMinutes + graceMinutes) return "due";
  return "unconfirmed";
}

export interface SummaryInput {
  doses: DoseOccurrence[];
  records: IntakeRecord[];
  sosRecords?: IntakeRecord[];
}

/** Daily summary per §4.1. SOS doses are excluded unless actually recorded. */
export function summarizeDay({ doses, records, sosRecords = [] }: SummaryInput): DailySummary {
  const summary: DailySummary = {
    scheduled: doses.length,
    taken: 0,
    missed: 0,
    skipped: 0,
    pending: 0,
    due: 0,
    unconfirmed: 0,
    sosTaken: sosRecords.length,
    percent: null,
  };

  for (const dose of doses) {
    const record = findRecordFor(
      records,
      dose.medicine.id,
      dose.date,
      dose.time,
      dose.occurrenceId ?? "",
    );
    const status: DoseDisplayStatus = record ? record.status : "unconfirmed";
    if (status === "taken") summary.taken += 1;
    else if (status === "missed") summary.missed += 1;
    else if (status === "skipped") summary.skipped += 1;
    else if (status === "unconfirmed") summary.unconfirmed += 1;
  }
  // Pending/due are only meaningful for "now" views; callers computing
  // summaries for today can enrich via statuses (see summarizeDisplay).
  summary.pending = Math.max(
    0,
    summary.scheduled -
      summary.taken -
      summary.missed -
      summary.skipped -
      summary.unconfirmed,
  );

  if (summary.scheduled > 0) {
    summary.percent = Math.round((summary.taken / summary.scheduled) * 100);
  }
  return summary;
}

/**
 * Match an intake record to a dose occurrence. Primary key is the stable
 * occurrenceId; a composite fallback (medicine+date+time) keeps records
 * created without an occurrenceId visible.
 */
function findRecordFor(
  records: IntakeRecord[],
  medicineId: string,
  date: string,
  time: string,
  occurrenceId: string,
): IntakeRecord | undefined {
  return records.find(
    (record) =>
      (record.occurrenceId !== undefined && record.occurrenceId === occurrenceId) ||
      (record.occurrenceId === undefined &&
        record.source === "scheduled" &&
        record.medicineId === medicineId &&
        record.scheduledDate === date &&
        record.scheduledTime === time),
  );
}

/** Count of recorded SOS doses for a medicine on a date. */
export function countSosTaken(
  records: IntakeRecord[],
  medicineId: string,
  date: string,
): number {
  return records.filter(
    (r) =>
      r.medicineId === medicineId &&
      r.scheduledDate === date &&
      r.source === "sos" &&
      r.status === "taken",
  ).length;
}

export interface WeekDaySummary {
  date: string;
  summary: DailySummary;
  /** False when nothing was scheduled that day (shown as "–", not 0%). */
  hasSchedule: boolean;
}

export type DisplayDose = DoseOccurrence & { displayStatus: DoseDisplayStatus };

/** Summarize doses that already carry derived display statuses. */
export function summarizeDisplay(
  doses: DisplayDose[],
  sosTaken: number,
): DailySummary {
  const summary: DailySummary = {
    scheduled: doses.length,
    taken: 0,
    missed: 0,
    skipped: 0,
    pending: 0,
    due: 0,
    unconfirmed: 0,
    sosTaken,
    percent: null,
  };
  for (const dose of doses) {
    switch (dose.displayStatus) {
      case "taken":
        summary.taken += 1;
        break;
      case "missed":
        summary.missed += 1;
        break;
      case "skipped":
        summary.skipped += 1;
        break;
      case "due":
        summary.due += 1;
        break;
      case "pending":
        summary.pending += 1;
        break;
      default:
        summary.unconfirmed += 1;
    }
  }
  if (summary.scheduled > 0) {
    summary.percent = Math.round((summary.taken / summary.scheduled) * 100);
  }
  return summary;
}

/** Attach derived display statuses to a list of doses. */
export function withDisplayStatus(
  doses: DoseOccurrence[],
  now: Date,
  graceMinutes: number,
): DisplayDose[] {
  return doses.map((dose) => ({
    ...dose,
    displayStatus: getDisplayStatus({ dose, now, graceMinutes }),
  }));
}

export interface WeekInput {
  startDate: string;
  days: number;
  medicines: Medicine[];
  schedules: MedicineSchedule[];
  records: IntakeRecord[];
}

/**
 * Daily summaries for a range of dates. Historical completion always uses the
 * schedule applicable on that particular date (§15 rule 11).
 */
export function buildRangeSummaries({
  startDate,
  days,
  medicines,
  schedules,
  records,
}: WeekInput): WeekDaySummary[] {
  const result: WeekDaySummary[] = [];
  for (let i = 0; i < days; i += 1) {
    const date = addDaysKey(startDate, i);
    const doses = getDosesForDate({ medicines, schedules, records, date });
    const dayRecords = records.filter((r) => r.scheduledDate === date);
    const sos = dayRecords.filter((r) => r.source === "sos");
    const scheduledRecords = dayRecords.filter((r) => r.source !== "sos");
    const summary = summarizeDay({ doses, records: scheduledRecords, sosRecords: sos });
    result.push({ date, summary, hasSchedule: doses.length > 0 });
  }
  return result;
}
