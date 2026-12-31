import type { Medicine } from "@/types";
import { isoNow, todayKey } from "@/utils/dates";

/**
 * Initial medicine data (DevDocument.md §9 + ReadMe.md).
 *
 * Times and dose quantities are AUTO-ASSIGNED from the transcribed
 * "Frequency as written" column (per the family's request):
 *   - "1+1"            -> one in the morning + one before sleeping at night
 *   - "Once daily"     -> morning (Norvasc: "HS" = at bedtime, per ReadMe)
 *   - "Three times"    -> morning, noon and evening
 *   - "SOS"            -> no routine times, recorded manually
 *
 * The medicines are seeded as ACTIVE with an unverified badge so the
 * dashboard works immediately; every time remains editable in the form and
 * the instructions below still ask for confirmation with the doctor.
 */
export interface SeedMedicine extends Omit<Medicine, "id" | "createdAt" | "updatedAt"> {
  key: string;
  /** Auto-assigned administration times ("HH:mm"). */
  times: string[];
}

export const INITIAL_MEDICINES: SeedMedicine[] = [
  {
    key: "nt-tox",
    name: "NT-TOX",
    genericName: "Nitazoxanide",
    category: "Gastrointestinal",
    strength: "500 mg",
    form: "tablet",
    doseQuantity: "1 tablet",
    frequency: "twice_daily",
    times: ["08:00", "21:30"],
    durationLabel: "Appears 2 days (unconfirmed)",
    instructions:
      "Duration circled on prescription - confirm with doctor or pharmacist. Times are auto-assigned defaults; adjust in Edit if needed.",
    status: "active",
    verified: false,
  },
  {
    key: "entamizole-ds",
    name: "Entamizole DS",
    genericName: "Metronidazole + diloxanide furoate",
    category: "Gastrointestinal",
    strength: undefined,
    form: "tablet",
    doseQuantity: "1 tablet",
    frequency: "twice_daily",
    times: ["08:00", "21:30"],
    durationLabel: "Appears 3 days (unconfirmed)",
    instructions:
      "Duration circled on prescription - confirm with doctor or pharmacist. Times are auto-assigned defaults; adjust in Edit if needed.",
    status: "active",
    verified: false,
  },
  {
    key: "spasfon",
    name: "Spasfon",
    genericName: "Antispasmodic (abdominal cramps)",
    category: "Gastrointestinal",
    strength: "40 mg",
    form: "tablet",
    doseQuantity: "1 tablet",
    frequency: "twice_daily",
    times: ["08:00", "21:30"],
    durationLabel: "10 days",
    instructions:
      "Brand and strength flagged on prescription - confirm with doctor or pharmacist. Times are auto-assigned defaults; adjust in Edit if needed.",
    status: "active",
    verified: false,
  },
  {
    key: "imodium",
    name: "Imodium",
    genericName: "Loperamide",
    category: "Gastrointestinal",
    strength: "2 mg",
    form: "tablet",
    doseQuantity: "1 tablet",
    frequency: "sos",
    times: ["08:00", "13:00", "16:30"],
    durationLabel: "As required",
    instructions:
      "As required: shown at morning, mid day and afternoon slots for recording - take only if needed. Consult the treating doctor before use if fever, blood in stools or significant abdominal pain occurs. SOS medicines generate no automatic reminders.",
    status: "active",
    verified: false,
  },
  {
    key: "risek",
    name: "Risek",
    genericName: "Omeprazole",
    category: "Gastrointestinal",
    strength: "20 mg",
    form: "capsule",
    doseQuantity: "1 capsule",
    frequency: "once_daily",
    times: ["08:00"],
    durationLabel: "10 days",
    instructions:
      "Times are auto-assigned defaults; adjust in Edit if needed. Omeprazole is usually taken before breakfast.",
    status: "active",
    verified: false,
  },
  {
    key: "actiflor",
    name: "Actiflor",
    genericName: "Saccharomyces boulardii (probiotic)",
    category: "Gastrointestinal",
    strength: "Sachet",
    form: "sachet",
    doseQuantity: "1 sachet",
    frequency: "twice_daily",
    times: ["08:00", "21:30"],
    durationLabel: "10 days",
    instructions:
      "Times are auto-assigned defaults; adjust in Edit if needed.",
    status: "active",
    verified: false,
  },
  {
    key: "fexet",
    name: "Fexet",
    genericName: "Fexofenadine",
    category: "Respiratory & Allergy",
    strength: "60 mg",
    form: "tablet",
    doseQuantity: "1 tablet",
    frequency: "once_daily",
    times: ["08:00"],
    durationLabel: "10 days",
    instructions:
      "Times are auto-assigned defaults; adjust in Edit if needed.",
    status: "active",
    verified: false,
  },
  {
    key: "cosome-e",
    name: "Cosome-E",
    genericName: "Cough medicine",
    category: "Respiratory & Allergy",
    strength: "Syrup",
    form: "syrup",
    doseQuantity: "1 dose",
    frequency: "three_times_daily",
    times: ["08:00", "14:00", "20:00"],
    durationLabel: "10 days",
    instructions:
      "Dose quantity and frequency flagged on prescription - confirm with doctor or pharmacist. Times are auto-assigned defaults (morning, noon, evening); adjust in Edit if needed.",
    status: "active",
    verified: false,
  },
  {
    key: "norvasc",
    name: "Norvasc",
    genericName: "Amlodipine (hypertension)",
    category: "Regular",
    strength: "5 mg",
    form: "tablet",
    doseQuantity: "1 tablet",
    frequency: "once_daily",
    times: ["21:30"],
    durationLabel: "30 days",
    instructions:
      "Timing/frequency unclear; 'HS' (at bedtime) appears written - assigned to bedtime per the transcription. Confirm with doctor or pharmacist.",
    status: "active",
    verified: false,
  },
  {
    key: "valtec",
    name: "Valtec",
    genericName: "Valsartan (hypertension)",
    category: "Regular",
    strength: "160 mg",
    form: "tablet",
    doseQuantity: "1 tablet",
    frequency: "once_daily",
    times: ["08:00"],
    durationLabel: "30 days",
    instructions:
      "Times are auto-assigned defaults; adjust in Edit if needed.",
    status: "active",
    verified: false,
  },
  {
    key: "thyroxine",
    name: "Thyroxine",
    genericName: "Levothyroxine (hypothyroidism)",
    category: "Regular",
    strength: "50 µg",
    form: "tablet",
    doseQuantity: "1 tablet",
    frequency: "once_daily",
    times: ["08:00"],
    durationLabel: "30 days",
    instructions:
      "Strength/unit flagged on prescription - confirm with doctor or pharmacist. Times are auto-assigned defaults; adjust in Edit if needed. Levothyroxine is usually taken in the morning on an empty stomach.",
    status: "active",
    verified: false,
  },
];

export function seedMedicinesFromTemplate(
  template: SeedMedicine,
  id: string,
): Medicine {
  const now = isoNow();
  return {
    ...template,
    id,
    // Medicines start working from the day they are seeded; the written
    // duration is informational and does not stop the doses.
    startDate: todayKey(),
    endDate: undefined,
    createdAt: now,
    updatedAt: now,
  };
}
