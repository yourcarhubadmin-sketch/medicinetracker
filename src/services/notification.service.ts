import type { Repositories } from "@/database/repositories/types";
import type { NotificationSettings } from "@/types";
import {
  getDosesForDate,
} from "@/services/schedule.service";
import type { ReminderItem } from "@/adapters/notification-adapter";
import { notificationAdapter } from "@/adapters/web/notifications";
import { dateTimeFrom, isoNow } from "@/utils/dates";

/**
 * Reminder planning. Phase 1 builds the reminder plan and hands it to the
 * platform adapter; the web adapter logs only. Phase 2 wires the Capacitor
 * Local Notifications adapter, Phase 4 the Electron Notification API (§6).
 */
export async function buildReminderPlan(
  repos: Repositories,
  notifications: NotificationSettings,
  days: number,
): Promise<ReminderItem[]> {
  if (!notifications.enabled) return [];
  const [medicines, schedules] = await Promise.all([
    repos.medicines.getAll(),
    repos.schedules.getAll(),
  ]);

  const items: ReminderItem[] = [];
  let date = new Date();
  for (let i = 0; i < days; i += 1) {
    const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const doses = getDosesForDate({ medicines, schedules, records: [], date: dateKey });
    for (const dose of doses) {
      // SOS medicines are visible at their soft slots but generate no
      // automatic reminders (§5.2, §15 rule 5).
      if (
        notifications.perMedicineDisabled[dose.medicine.id] ||
        dose.medicine.frequency === "sos"
      ) {
        continue;
      }
      items.push({
        occurrenceId: dose.occurrenceId ?? "",
        title: "Medicine Reminder",
        body: `It is time to take ${dose.medicine.name}${dose.medicine.strength ? ` ${dose.medicine.strength}` : ""}.`,
        when: isoNow(dateTimeFrom(dateKey, dose.time)),
      });
    }
    date = addDaysKeyToDate(date, 1);
  }
  return items;
}

function addDaysKeyToDate(date: Date, amount: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

/** Rebuild schedules after startup or medicine changes (§13). */
export async function rebuildReminders(
  repos: Repositories,
  notifications: NotificationSettings,
): Promise<void> {
  const plan = await buildReminderPlan(repos, notifications, 7);
  await notificationAdapter.cancelAll();
  await notificationAdapter.scheduleBatch(plan);
}

/** Cancel the reminder for a dose that was just recorded (§15 rule 4). */
export async function cancelReminder(occurrenceId?: string): Promise<void> {
  if (!occurrenceId) return;
  await notificationAdapter.cancel(occurrenceId);
}

export { notificationAdapter };
