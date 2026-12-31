import type {
  NotificationAdapter,
  ReminderItem,
} from "@/adapters/notification-adapter";
import { detectPlatform } from "@/adapters/platform";
import { useSettingsStore } from "@/stores/settings";
// Static import (the standard Capacitor pattern): the dynamic import()
// interop broke on Android with "LocalNotifications.then() is not
// implemented". The plugin's web implementation is a safe no-op target;
// calls are always platform-guarded.
import { LocalNotifications } from "@capacitor/local-notifications";

const ICON_URL = "icon.png";

/** Show an immediate browser/Electron notification if permission allows. */
async function showNotification(title: string, body: string): Promise<void> {
  if (typeof Notification === "undefined") return;
  if (Notification.permission !== "granted") return;
  try {
    new Notification(title, { body, icon: ICON_URL });
  } catch {
    // Some contexts (older WebViews) require the service-worker path; a
    // failed notification must never crash the app.
  }
}

/**
 * Web adapter (§6): browser notifications while the app is open. For an
 * installable offline app the PWA service worker exists, but background
 * push-style scheduling is not available without a server - documented in
 * Settings via describe().
 */
class WebNotificationAdapter implements NotificationAdapter {
  describe(): string {
    return "Reminders appear while the app is open in this browser. On Android, reminders also work when the app is closed.";
  }

  async requestPermissions(): Promise<boolean> {
    if (typeof Notification === "undefined") return false;
    if (Notification.permission === "granted") return true;
    if (Notification.permission === "denied") return false;
    const result = await Notification.requestPermission();
    return result === "granted";
  }

  async notify({ title, body }: { title: string; body: string }): Promise<void> {
    await showNotification(title, body);
  }

  async scheduleBatch(items: ReminderItem[]): Promise<void> {
    if (items.length > 0) {
      console.debug(
        `[notifications] web adapter: ${items.length} reminder(s) planned (in-app loop active)`,
      );
    }
  }

  async cancel(): Promise<void> {
    // In-app loop skips doses already recorded; nothing to cancel.
  }

  async cancelAll(): Promise<void> {
    // Nothing to cancel on web.
  }
}

/**
 * Electron adapter (§6.4): renderer-side Chromium notifications. The window
 * hides to a tray icon when closed so reminders keep running; tapping a
 * notification brings the window back via the preload bridge.
 */
class ElectronNotificationAdapter implements NotificationAdapter {
  describe(): string {
    return "Desktop reminders appear even when the window is closed - the app keeps running in the system tray.";
  }

  async requestPermissions(): Promise<boolean> {
    // Electron renders notifications via the OS; Chromium on Windows does not
    // gate the renderer Notification API behind a permission prompt.
    return typeof Notification !== "undefined";
  }

  async notify({ title, body }: { title: string; body: string }): Promise<void> {
    if (typeof Notification === "undefined") return;
    const bridge = (
      window as unknown as { medicineTrackerDb?: { focusWindow?: () => void } }
    ).medicineTrackerDb;
    try {
      const notification = new Notification(title, {
        body,
        icon: "icon.png",
        silent: !useSettingsStore.getState().notifications.sound,
      });
      notification.onclick = () => {
        bridge?.focusWindow?.();
        notification.close();
      };
    } catch {
      // A failed notification must never crash the app.
    }
  }

  async scheduleBatch(items: ReminderItem[]): Promise<void> {
    if (items.length > 0) {
      console.debug(
        `[notifications] electron adapter: ${items.length} reminder(s) planned (in-app loop active)`,
      );
    }
  }

  async cancel(): Promise<void> {
    // In-app loop skips doses already recorded.
  }

  async cancelAll(): Promise<void> {
    // Nothing persistent to cancel.
  }
}

/**
 * Android adapter (§6.3, Phase 2): Capacitor Local Notifications. Schedules
 * with the plugin's AlarmManager-backed scheduler so reminders fire when the
 * app is closed and after device reboot (the plugin re-registers delivered
 * through its boot receiver).
 */
class AndroidNotificationAdapter implements NotificationAdapter {
  describe(): string {
    return "Native Android reminders are scheduled even when the app is closed. Exact alarms depend on your device's battery settings; allow unrestricted background activity for this app for best reliability.";
  }

  /** Stable integer notification id derived from the occurrence id (§8.6). */
  private notificationId(occurrenceId: string): number {
    let hash = 5381;
    for (let i = 0; i < occurrenceId.length; i += 1) {
      hash = ((hash << 5) + hash + occurrenceId.charCodeAt(i)) | 0;
    }
    return Math.abs(hash);
  }

  async requestPermissions(): Promise<boolean> {
    try {
      const result = await LocalNotifications.requestPermissions();
      return result.display === "granted";
    } catch (error) {
      console.error("[notifications] android permissions failed", error);
      return false;
    }
  }

  async notify({ title, body }: { title: string; body: string }): Promise<void> {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 2_147_483_647),
            title,
            body,
            schedule: { at: new Date(Date.now() + 500) },
          },
        ],
      });
    } catch (error) {
      console.error("[notifications] android notify failed", error);
    }
  }

  async scheduleBatch(items: ReminderItem[]): Promise<void> {
    if (items.length === 0) return;
    // isExactNotification: false avoids the exact-alarm permission screen
    // during startup; inexact alarms are sufficient for medicine reminders
    // (§6.3 fallback). Failures are logged, never thrown to the caller.
    try {
      await LocalNotifications.schedule({
        notifications: items.map((item) => ({
          id: this.notificationId(item.occurrenceId),
          title: item.title,
          body: item.body,
          schedule: {
            at: new Date(item.when),
            allowWhileIdle: true,
            isExactNotification: false,
          },
        })),
      });
    } catch (error) {
      console.error("[notifications] android schedule failed", error);
    }
  }

  async cancel(occurrenceId: string): Promise<void> {
    try {
      await LocalNotifications.cancel({
        notifications: [{ id: this.notificationId(occurrenceId) }],
      });
    } catch (error) {
      console.error("[notifications] android cancel failed", error);
    }
  }

  async cancelAll(): Promise<void> {
    try {
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length === 0) return;
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    } catch (error) {
      console.error("[notifications] android cancelAll failed", error);
    }
  }
}

export function createNotificationAdapter(): NotificationAdapter {
  const platform = detectPlatform();
  if (platform === "android") {
    return new AndroidNotificationAdapter();
  }
  if (platform === "electron") {
    return new ElectronNotificationAdapter();
  }
  return new WebNotificationAdapter();
}

export const notificationAdapter = createNotificationAdapter();
