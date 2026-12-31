import { z } from "zod";
import type {
  Medicine,
  MedicineSchedule,
  MedicineStatus,
} from "@/types";
import type { Repositories } from "@/database/repositories/types";
import { DomainError } from "@/services/intake.service";
import { isoNow, timeToMinutes } from "@/utils/dates";
import { newId } from "@/utils/id";

const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Default administration times per frequency, derived from the prescription
 * transcription (ReadMe.md): "1+1" = one in the morning + one before
 * sleeping; three times daily = morning, noon and evening. The user can
 * change every time in the medicine form.
 */
export const DEFAULT_FREQUENCY_TIMES: Record<Medicine["frequency"], string[]> = {
  once_daily: ["08:00"],
  twice_daily: ["08:00", "21:30"],
  three_times_daily: ["08:00", "14:00", "20:00"],
  four_times_daily: ["08:00", "13:00", "18:00", "22:00"],
  custom: [],
  // SOS: soft morning / mid day / afternoon slots - visible on the
  // dashboard, but no automatic reminders are generated (§5.2).
  sos: ["08:00", "13:00", "16:30"],
};

export function defaultTimesForFrequency(frequency: Medicine["frequency"]): string[] {
  if (frequency === "custom") return [""]; // one empty row for the user to fill
  return [...DEFAULT_FREQUENCY_TIMES[frequency]];
}

/** Sensible dose-quantity default per form (e.g. "1 tablet", "1 sachet"). */
export function defaultDoseQuantityForForm(form: Medicine["form"]): string {
  switch (form) {
    case "tablet":
      return "1 tablet";
    case "capsule":
      return "1 capsule";
    case "sachet":
      return "1 sachet";
    case "syrup":
      return "1 dose";
    case "drops":
      return "1 drop";
    default:
      return "1";
  }
}

/** Expected number of daily times per frequency (§5.2). */
export function expectedTimesFor(frequency: Medicine["frequency"]): number | null {
  switch (frequency) {
    case "once_daily":
      return 1;
    case "twice_daily":
      return 2;
    case "three_times_daily":
      return 3;
    case "four_times_daily":
      return 4;
    default:
      return null; // custom (>=1), sos (0)
  }
}

export const medicineFormSchema = z
  .object({
    name: z.string().trim().min(1, "Medicine name is required."),
    genericName: z.string().trim().optional(),
    category: z.string().trim().optional(),
    strength: z.string().trim().optional(),
    form: z.enum(["tablet", "capsule", "syrup", "sachet", "injection", "drops", "other"]),
    doseQuantity: z.string().trim().optional(),
    frequency: z.enum([
      "once_daily",
      "twice_daily",
      "three_times_daily",
      "four_times_daily",
      "custom",
      "sos",
    ]),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
    durationLabel: z.string().trim().optional(),
    instructions: z.string().trim().optional(),
    times: z.array(z.string().regex(timePattern, "Use HH:mm, e.g. 08:00.")),
    status: z.enum(["draft", "active", "paused", "discontinued"]),
    verified: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const expected = expectedTimesFor(data.frequency);
    if (expected !== null && data.times.length !== expected) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["times"],
        message: `This frequency needs exactly ${expected} time(s) per day.`,
      });
    }
    if (data.frequency === "custom" && data.times.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["times"],
        message: "Add at least one reminder time.",
      });
    }
    if (data.status === "active" && data.frequency !== "sos" && data.times.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["times"],
        message: "An active medicine needs at least one daily time (or SOS).",
      });
    }
    if (data.status === "active" && !data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["startDate"],
        message: "An active medicine needs a start date (§15 rule 1).",
      });
    }
    if (
      data.startDate &&
      data.endDate &&
      timeCompare(data.startDate, data.endDate) > 0
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "End date must be after the start date.",
      });
    }
  });

function timeCompare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export type MedicineFormValues = z.infer<typeof medicineFormSchema>;

/** Validate and persist a medicine together with its schedules. */
export async function saveMedicine(
  repos: Repositories,
  values: MedicineFormValues,
  existing?: Medicine | null,
): Promise<Medicine> {
  const parsed = medicineFormSchema.safeParse(values);
  if (!parsed.success) {
    throw new DomainError(parsed.error.issues[0]?.message ?? "Invalid medicine data.");
  }
  const data = parsed.data;
  const now = isoNow();

  const medicine: Medicine = {
    id: existing?.id ?? newId(),
    name: data.name,
    genericName: data.genericName || undefined,
    category: data.category || undefined,
    strength: data.strength || undefined,
    form: data.form,
    doseQuantity: data.doseQuantity || undefined,
    frequency: data.frequency,
    startDate: data.startDate || undefined,
    endDate: data.endDate || undefined,
    durationLabel: data.durationLabel || undefined,
    instructions: data.instructions || undefined,
    status: data.status,
    verified: data.verified,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  // Schedules are rebuilt on every save. Historical intake records keep their
  // own occurrence ids, so past records are never rewritten (§15 rule 2).
  const sortedTimes = [...data.times].sort((a, b) => timeToMinutes(a) - timeToMinutes(b));
  const schedules: MedicineSchedule[] = sortedTimes.map((time) => ({
    id: newId(),
    medicineId: medicine.id,
    time,
    enabled: true,
  }));

  await repos.medicines.put(medicine);
  await repos.schedules.deleteByMedicine(medicine.id);
  await repos.schedules.putMany(schedules);
  return medicine;
}

/** Change lifecycle status with guard rails (§5.1, §15). */
export async function setMedicineStatus(
  repos: Repositories,
  medicine: Medicine,
  status: MedicineStatus,
): Promise<Medicine> {
  if (status === "active") {
    const schedules = await repos.schedules.getByMedicine(medicine.id);
    if (medicine.frequency !== "sos" && schedules.length === 0) {
      throw new DomainError(
        "Add at least one daily time before activating reminders.",
      );
    }
    if (!medicine.startDate) {
      throw new DomainError("Set a start date before activating reminders.");
    }
  }
  const updated: Medicine = {
    ...medicine,
    status,
    verified: status === "active" ? true : medicine.verified,
    updatedAt: isoNow(),
  };
  await repos.medicines.put(updated);
  return updated;
}

/**
 * Delete a medicine entirely, including its schedules and recorded intake
 * history. Used when a family member explicitly removes a medicine from the
 * list (the UI confirms before calling this). For keeping history, prefer
 * discontinuing instead (§5.1).
 */
export async function deleteMedicine(
  repos: Repositories,
  medicine: Medicine,
): Promise<void> {
  await repos.intakes.deleteByMedicine(medicine.id);
  await repos.schedules.deleteByMedicine(medicine.id);
  await repos.medicines.delete(medicine.id);
}

export async function getMedicineWithSchedules(
  repos: Repositories,
  id: string,
): Promise<{ medicine: Medicine; schedules: MedicineSchedule[] } | null> {
  const medicine = await repos.medicines.get(id);
  if (!medicine) return null;
  const schedules = await repos.schedules.getByMedicine(id);
  schedules.sort((a, b) => a.time.localeCompare(b.time));
  return { medicine, schedules };
}
