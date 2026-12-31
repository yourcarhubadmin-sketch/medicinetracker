import { useEffect, useState, type ReactNode } from "react";
import { getRepositories, flushPendingWrites } from "@/database/database";
import { useMedicineStore } from "@/stores/medicines";
import { useIntakeStore } from "@/stores/intakes";
import { useSettingsStore } from "@/stores/settings";
import { addDaysKey, todayKey } from "@/utils/dates";
import { rebuildReminders } from "@/services/notification.service";
import { startReminderScheduler } from "@/services/reminder-scheduler";
import { notificationAdapter } from "@/adapters/web/notifications";
import { detectPlatform } from "@/adapters/platform";

/**
 * App initialization: open the database (running migrations + seeding on
 * first launch), then hydrate stores and reconcile reminder schedules (§13).
 *
 * Every stage reports its progress on the loading screen, and reminder
 * failures are logged but can never block the app (§13: notifications are
 * auxiliary - the database is the source of truth).
 */
export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("Starting…");
  const [fatal, setFatal] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Desktop SQLite: flush pending writes when the window goes away (§8).
    const onBeforeUnload = () => {
      void flushPendingWrites();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") void flushPendingWrites();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibilityChange);
    (async () => {
      try {
        setStatus("Opening local database…");
        await getRepositories();
        if (cancelled) return;

        setStatus("Loading medicines…");
        const today = todayKey();
        await Promise.all([
          useMedicineStore.getState().load(),
          useIntakeStore.getState().loadRange(addDaysKey(today, -30), addDaysKey(today, 2)),
          useSettingsStore.getState().load(),
        ]);
        if (cancelled) return;

        setStatus("Preparing reminders…");
        try {
          // Schedule reconciliation at startup (§13 rule 3). On Android,
          // request notification permission up front so reminders can show.
          if (detectPlatform() === "android") {
            await notificationAdapter.requestPermissions().catch(() => false);
          }
          const { notifications } = useSettingsStore.getState();
          await rebuildReminders(await getRepositories(), notifications);
        } catch (reminderError) {
          // Non-fatal: reminder scheduling problems must never block the
          // app. The database remains the source of truth (§13).
          console.error("[reminders] startup scheduling failed", reminderError);
        }
        startReminderScheduler();
        if (!cancelled) setReady(true);
      } catch (error) {
        if (!cancelled) {
          setFatal(
            error instanceof Error
              ? `${error.message}`
              : "Failed to start the app.",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  if (fatal) {
    return (
      <div className="p-6">
        <h1 className="text-xl font-bold text-destructive">
          The app could not start
        </h1>
        <p className="mt-2 text-muted-foreground">{fatal}</p>
        <p className="mt-4 text-sm text-muted-foreground">
          Close the app completely and open it again. If this keeps happening,
          reinstall the app (this erases local data) and restore a backup.
        </p>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3">
        <p className="text-lg text-muted-foreground">Opening Medicine Tracker…</p>
        <p className="text-sm text-muted-foreground">{status}</p>
      </div>
    );
  }

  return <>{children}</>;
}
