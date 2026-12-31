export interface NotificationSettings {
  enabled: boolean;
  sound: boolean;
  vibration: boolean;
  followupEnabled: boolean;
  followupMinutes: number;
  quietHoursEnabled: boolean;
  /** "HH:mm" */
  quietStart?: string;
  /** "HH:mm" */
  quietEnd?: string;
  /** Per-medicine notification control (§6.2): medicineId -> disabled. */
  perMedicineDisabled: Record<string, boolean>;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  sound: true,
  vibration: true,
  followupEnabled: false,
  followupMinutes: 30,
  quietHoursEnabled: false,
  perMedicineDisabled: {},
};

export interface AppSettings {
  patientName: string;
  /** Minutes after the scheduled time a dose is still "due" before it
   * becomes eligible for missed status (§7.3). */
  graceMinutes: number;
  /** Local "HH:mm" when the end-of-day review prompt appears. */
  reviewTime: string;
  /** SHA-256 hex hash of the optional PIN lock (§12) - never the PIN itself. */
  pinHash?: string;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  patientName: "Ammi Jee",
  graceMinutes: 120,
  reviewTime: "21:00",
};
