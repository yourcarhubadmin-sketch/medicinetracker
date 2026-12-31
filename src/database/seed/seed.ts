import type { MedicineSchedule } from "@/types";
import type { Repositories } from "@/database/repositories/types";
import { createJsonSettings } from "@/database/web/repositories";
import {
  INITIAL_MEDICINES,
  seedMedicinesFromTemplate,
} from "@/database/seed/initialMedicines";
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_NOTIFICATION_SETTINGS,
  type AppSettings,
  type NotificationSettings,
} from "@/types";
import { isoNow, todayKey } from "@/utils/dates";
import { newId } from "@/utils/id";

export const SETTINGS_KEYS = {
  seedVersion: "seed_version",
  app: "app_settings",
  notifications: "notification_settings",
} as const;

const SEED_VERSION = 3;

/** Soft reminder slots for SOS medicines (visible, but no auto reminders). */
export const SOS_SOFT_TIMES = ["08:00", "13:00", "16:30"];

function schedulesFromTemplate(
  template: (typeof INITIAL_MEDICINES)[number],
  medicineId: string,
): MedicineSchedule[] {
  const times = template.frequency === "sos" ? SOS_SOFT_TIMES : template.times;
  return times.map((time) => ({
    id: newId(),
    medicineId,
    time,
    enabled: true,
  }));
}

/**
 * First-run seeding (§9 as adjusted by the family): medicines from the
 * prescription transcription with auto-assigned times, active from today.
 * Guarded by a seed_version key; older seeds are upgraded in place.
 */
export async function seedIfEmpty(repos: Repositories): Promise<void> {
  const json = createJsonSettings(repos.settings);
  const seeded = await json.get<number>(SETTINGS_KEYS.seedVersion, 0);
  if (seeded >= SEED_VERSION) return;

  const count = await repos.medicines.count();
  if (count === 0) {
    for (const template of INITIAL_MEDICINES) {
      const medicine = seedMedicinesFromTemplate(template, newId());
      await repos.medicines.put(medicine);
      await repos.schedules.putMany(
        schedulesFromTemplate(template, medicine.id),
      );
    }
  } else if (seeded < 3) {
    // Upgrade pass: untouched draft medicines from the old seed get their
    // auto-assigned times and activate; SOS medicines get their soft
    // morning / mid day / afternoon slots (seed v3). Medicines the user
    // already edited (active with times) are left alone.
    const medicines = await repos.medicines.getAll();
    for (const template of INITIAL_MEDICINES) {
      const medicine = medicines.find((m) => m.name === template.name);
      if (!medicine) continue;
      const existing = await repos.schedules.getByMedicine(medicine.id);
      if (medicine.status === "draft" && existing.length === 0) {
        const updated = {
          ...medicine,
          status: "active" as const,
          startDate: todayKey(),
          doseQuantity: medicine.doseQuantity ?? template.doseQuantity,
          updatedAt: isoNow(),
        };
        await repos.medicines.put(updated);
        await repos.schedules.putMany(
          schedulesFromTemplate(template, medicine.id),
        );
      } else if (
        medicine.frequency === "sos" &&
        medicine.status === "active" &&
        existing.length === 0
      ) {
        // v3: SOS medicines become visible at their soft slots.
        await repos.schedules.putMany(
          schedulesFromTemplate(template, medicine.id),
        );
      }
    }
  }

  const existingApp = await json.get<AppSettings | null>(SETTINGS_KEYS.app, null);
  if (!existingApp) {
    await json.set(SETTINGS_KEYS.app, DEFAULT_APP_SETTINGS);
  }
  const existingNotifications = await json.get<NotificationSettings | null>(
    SETTINGS_KEYS.notifications,
    null,
  );
  if (!existingNotifications) {
    await json.set(SETTINGS_KEYS.notifications, DEFAULT_NOTIFICATION_SETTINGS);
  }

  await json.set(SETTINGS_KEYS.seedVersion, SEED_VERSION);
}
