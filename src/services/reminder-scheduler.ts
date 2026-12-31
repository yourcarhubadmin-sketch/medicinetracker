import type { NotificationSettings } from "@/types";
import type { DisplayDose } from "@/services/schedule.service";
import { getDosesForDate, withDisplayStatus } from "@/services/schedule.service";
import { dateTimeFrom, timeToMinutes, toDateKey } from "@/utils/dates";
import { useMedicineStore } from "@/stores/medicines";
import { useIntakeStore } from "@/stores/intakes";
import { useSettingsStore } from "@/stores/settings";
import { notificationAdapter } from "@/adapters/web/notifications";

/**
 * In-app reminder loop for web and Electron (§6). Native Android scheduling
 * is handled by the Capacitor adapter (§6.3); this scheduler complements it
 * while the app is open, and is the primary mechanism on desktop/web where
 * no background scheduling exists.
 *
 * Reminders are only notifications - they never mark doses taken (§6.1) and
 * a dismissed notification is not consumption (§15 rule 10).
 */

export type ReminderKind = "due" | "followup";

export interface ReminderDecision {
  occurrenceId: string;
  kind: ReminderKind;
  title: string;
  body: string;
}

export function isQuietHours(now: Date, settings: NotificationSettings): boolean {
  if (!settings.quietHoursEnabled) return false;
  const start = timeToMinutes(settings.quietStart ?? "22:00");
  const end = timeToMinutes(settings.quietEnd ?? "06:00");
  if (start === end) return false;
  const minutes = now.getHours() * 60 + now.getMinutes();
  return start < end
    ? minutes >= start && minutes < end
    : minutes >= start || minutes < end; // overnight window, e.g. 22:00-06:00
}

function medicineLabel(dose: DisplayDose): string {
  const strength = dose.medicine.strength ? ` ${dose.medicine.strength}` : "";
  return `${dose.medicine.name}${strength}`;
}

/** Pure decision function: which reminders should fire right now? */
export function decideReminders({
  doses,
  now,
  notifications,
  firedKeys,
}: {
  doses: DisplayDose[];
  now: Date;
  notifications: NotificationSettings;
  firedKeys: Set<string>;
}): ReminderDecision[] {
  if (!notifications.enabled) return [];
  if (isQuietHours(now, notifications)) return [];

  const decisions: ReminderDecision[] = [];
  const nowMs = now.getTime();

  for (const dose of doses) {
    if (dose.isSos || !dose.occurrenceId) continue;
    // SOS medicines generate no automatic reminders (§5.2, §15 rule 5).
    if (dose.medicine.frequency === "sos") continue;
    if (notifications.perMedicineDisabled[dose.medicineId]) continue;
    if (dose.record?.status === "taken" || dose.record?.status === "missed") continue;

    const scheduledMs = dateTimeFrom(dose.date, dose.time).getTime();

    // Main reminder at the scheduled time (while status is "due").
    if (dose.displayStatus === "due" && !firedKeys.has(`${dose.occurrenceId}:due`)) {
      decisions.push({
        occurrenceId: dose.occurrenceId,
        kind: "due",
        title: "Medicine Reminder",
        body: `It is time to take ${medicineLabel(dose)}.`,
      });
    }

    // Optional follow-up: still unrecorded N minutes after the scheduled time.
    if (
      notifications.followupEnabled &&
      !firedKeys.has(`${dose.occurrenceId}:followup`) &&
      (dose.displayStatus === "due" || dose.displayStatus === "unconfirmed")
    ) {
      const followupAt = scheduledMs + notifications.followupMinutes * 60_000;
      if (nowMs >= followupAt) {
        decisions.push({
          occurrenceId: dose.occurrenceId,
          kind: "followup",
          title: "Medicine Reminder",
          body: `Was ${medicineLabel(dose)} taken? It has not been recorded.`,
        });
      }
    }
  }
  return decisions;
}

function fireKey(occurrenceId: string, kind: ReminderKind): string {
  return `${occurrenceId}:${kind}`;
}

/** Compute today's doses with display statuses from the current stores. */
function currentDoses(now: Date): DisplayDose[] {
  const { medicines, schedules } = useMedicineStore.getState();
  const { records } = useIntakeStore.getState();
  const date = toDateKey(now);
  return withDisplayStatus(
    getDosesForDate({ medicines, schedules, records, date }),
    now,
    useSettingsStore.getState().app.graceMinutes,
  );
}

let timer: number | null = null;

/** Start the 30-second reminder loop (idempotent). */
export function startReminderScheduler(): void {
  if (timer !== null) return;
  timer = window.setInterval(async () => {
    try {
      const { notifications } = useSettingsStore.getState();
      const now = new Date();
      const decisions = decideReminders({
        doses: currentDoses(now),
        now,
        notifications,
        firedKeys,
      });
      for (const decision of decisions) {
        await notificationAdapter.notify({
          title: decision.title,
          body: decision.body,
        });
        firedKeys.add(fireKey(decision.occurrenceId, decision.kind));
      }
    } catch (error) {
      console.error("[reminders] scheduler tick failed", error);
    }
  }, 30_000);
}

/** Reminder decisions already fired in this session (deduplication set). */
const firedKeys = new Set<string>();

/** For tests and manual verification. */
export function resetReminderStateForTests(): void {
  firedKeys.clear();
}
