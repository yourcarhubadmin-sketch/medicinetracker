/**
 * Notification adapter interface. Each platform provides an implementation;
 * the app services only ever talk to this interface (§2, §6).
 */
export interface ReminderItem {
  /** Stable dose-occurrence id (§8.6). */
  occurrenceId: string;
  title: string;
  body: string;
  /** ISO datetime when the reminder should fire. */
  when: string;
}

export interface ImmediateNotification {
  title: string;
  body: string;
}

export interface NotificationAdapter {
  /** Human-readable reminder reliability note shown in Settings (§6.3). */
  describe(): string;
  requestPermissions(): Promise<boolean>;
  /** Show a notification now (used by the in-app scheduler). */
  notify(item: ImmediateNotification): Promise<void>;
  /** Schedule future reminders (native adapters) or record the plan (web). */
  scheduleBatch(items: ReminderItem[]): Promise<void>;
  cancel(occurrenceId: string): Promise<void>;
  cancelAll(): Promise<void>;
}
