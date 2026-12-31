export type MedicineForm =
  | "tablet"
  | "capsule"
  | "syrup"
  | "sachet"
  | "injection"
  | "drops"
  | "other";

/**
 * Frequency types from DevDocument.md §5.2:
 * once/twice/three/four times daily, custom, and SOS (as required).
 */
export type Frequency =
  | "once_daily"
  | "twice_daily"
  | "three_times_daily"
  | "four_times_daily"
  | "custom"
  | "sos";

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  once_daily: "Once daily",
  twice_daily: "Twice daily",
  three_times_daily: "Three times daily",
  four_times_daily: "Four times daily",
  custom: "Custom schedule",
  sos: "SOS (as required)",
};

export const FORM_LABELS: Record<MedicineForm, string> = {
  tablet: "Tablet",
  capsule: "Capsule",
  syrup: "Syrup",
  sachet: "Sachet",
  injection: "Injection",
  drops: "Drops",
  other: "Other",
};

/**
 * Lifecycle status. Draft medicines are unverified prescription entries that
 * must be confirmed (times + doses) before they generate reminders or doses
 * (DevDocument.md §9).
 */
export type MedicineStatus = "draft" | "active" | "paused" | "discontinued";

export const MEDICINE_STATUS_LABELS: Record<MedicineStatus, string> = {
  draft: "Draft - needs confirmation",
  active: "Active",
  paused: "Paused",
  discontinued: "Discontinued",
};

export interface MedicineSchedule {
  id: string;
  medicineId: string;
  /** Local wall-clock time, "HH:mm" (24h). */
  time: string;
  /** Per-dose quantity override, e.g. "1 tablet". */
  doseQuantity?: string;
  enabled: boolean;
}

export interface Medicine {
  id: string;
  /** Brand name. */
  name: string;
  genericName?: string;
  /** Category, e.g. "Gastrointestinal" (used for grouping on the Medicines page). */
  category?: string;
  strength?: string;
  form: MedicineForm;
  /** Default dose quantity, e.g. "1 tablet". */
  doseQuantity?: string;
  frequency: Frequency;
  /** Local dates, "YYYY-MM-DD". */
  startDate?: string;
  endDate?: string;
  /** Free-text duration from the prescription, e.g. "10 days (unconfirmed)". */
  durationLabel?: string;
  instructions?: string;
  status: MedicineStatus;
  /** False while details still need confirmation with the doctor. */
  verified: boolean;
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

/** Input accepted by the medicine form / medication service. */
export interface MedicineInput {
  name: string;
  genericName?: string;
  category?: string;
  strength?: string;
  form: MedicineForm;
  doseQuantity?: string;
  frequency: Frequency;
  startDate?: string;
  endDate?: string;
  durationLabel?: string;
  instructions?: string;
  times: string[]; // "HH:mm" entries; empty for SOS
  status: MedicineStatus;
  verified: boolean;
}
