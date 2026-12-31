import { describe, expect, it } from "vitest";
import {
  decideReminders,
  isQuietHours,
} from "@/services/reminder-scheduler";
import { getDosesForDate, withDisplayStatus } from "@/services/schedule.service";
import { DEFAULT_NOTIFICATION_SETTINGS, type NotificationSettings } from "@/types";
import { TEST_DATE, makeMedicine, makeSchedule } from "./helpers";

function at(hour: number, minute: number): Date {
  return new Date(2026, 11, 31, hour, minute);
}

function buildDoses(now: Date, graceMinutes = 120) {
  const medicine = makeMedicine({ id: "med-1" });
  const schedule = makeSchedule(medicine.id, "08:00");
  const doses = getDosesForDate({
    medicines: [medicine],
    schedules: [schedule],
    records: [],
    date: TEST_DATE,
  });
  return withDisplayStatus(doses, now, graceMinutes);
}

describe("isQuietHours", () => {
  const base: NotificationSettings = {
    ...DEFAULT_NOTIFICATION_SETTINGS,
    quietHoursEnabled: true,
    quietStart: "22:00",
    quietEnd: "06:00",
  };

  it("is off when disabled", () => {
    expect(
      isQuietHours(at(23, 0), { ...base, quietHoursEnabled: false }),
    ).toBe(false);
  });

  it("handles overnight windows (22:00-06:00)", () => {
    expect(isQuietHours(at(23, 30), base)).toBe(true);
    expect(isQuietHours(at(3, 0), base)).toBe(true);
    expect(isQuietHours(at(12, 0), base)).toBe(false);
  });

  it("handles same-day windows", () => {
    const s: NotificationSettings = { ...base, quietStart: "13:00", quietEnd: "15:00" };
    expect(isQuietHours(at(14, 0), s)).toBe(true);
    expect(isQuietHours(at(16, 0), s)).toBe(false);
  });
});

describe("decideReminders", () => {
  it("fires the main reminder while a dose is due", () => {
    const now = at(8, 30); // within grace of 08:00
    const fired = new Set<string>();
    const decisions = decideReminders({
      doses: buildDoses(now),
      now,
      notifications: DEFAULT_NOTIFICATION_SETTINGS,
      firedKeys: fired,
    });
    expect(decisions).toHaveLength(1);
    expect(decisions[0].kind).toBe("due");
    expect(decisions[0].body).toContain("Valtec");
  });

  it("never fires for already-taken doses (notifications are not proof)", () => {
    const now = at(8, 30);
    const doses = buildDoses(now).map((dose) => ({
      ...dose,
      displayStatus: "taken" as const,
    }));
    const decisions = decideReminders({
      doses,
      now,
      notifications: DEFAULT_NOTIFICATION_SETTINGS,
      firedKeys: new Set(),
    });
    expect(decisions).toHaveLength(0);
  });

  it("does not re-fire within the same session", () => {
    const now = at(8, 30);
    const doses = buildDoses(now);
    const fired = new Set<string>();
    const first = decideReminders({
      doses,
      now,
      notifications: DEFAULT_NOTIFICATION_SETTINGS,
      firedKeys: fired,
    });
    fired.add(`${first[0].occurrenceId}:${first[0].kind}`);
    const second = decideReminders({
      doses,
      now,
      notifications: DEFAULT_NOTIFICATION_SETTINGS,
      firedKeys: fired,
    });
    expect(second).toHaveLength(0);
  });

  it("sends a follow-up after the configured delay when still unrecorded", () => {
    const settings: NotificationSettings = {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      followupEnabled: true,
      followupMinutes: 30,
    };
    const now = at(8, 45); // past grace? no - within grace, past followup (08:30)
    const decisions = decideReminders({
      doses: buildDoses(now),
      now,
      notifications: settings,
      firedKeys: new Set(),
    });
    // Both due-reminder and follow-up are pending; follow-up must be among them.
    expect(decisions.some((d) => d.kind === "followup")).toBe(true);
    expect(decisions.some((d) => d.body.startsWith("Was Valtec"))).toBe(true);
  });

  it("respects quiet hours", () => {
    const settings: NotificationSettings = {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      quietHoursEnabled: true,
      quietStart: "08:00",
      quietEnd: "09:00",
    };
    const decisions = decideReminders({
      doses: buildDoses(at(8, 30)),
      now: at(8, 30),
      notifications: settings,
      firedKeys: new Set(),
    });
    expect(decisions).toHaveLength(0);
  });

  it("respects per-medicine disable (§6.2)", () => {
    const settings: NotificationSettings = {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      perMedicineDisabled: { "med-1": true },
    };
    const decisions = decideReminders({
      doses: buildDoses(at(8, 30)),
      now: at(8, 30),
      notifications: settings,
      firedKeys: new Set(),
    });
    expect(decisions).toHaveLength(0);
  });

  it("does nothing when reminders are disabled", () => {
    const decisions = decideReminders({
      doses: buildDoses(at(8, 30)),
      now: at(8, 30),
      notifications: { ...DEFAULT_NOTIFICATION_SETTINGS, enabled: false },
      firedKeys: new Set(),
    });
    expect(decisions).toHaveLength(0);
  });
});
