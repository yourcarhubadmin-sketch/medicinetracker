import { create } from "zustand";
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_NOTIFICATION_SETTINGS,
  type AppSettings,
  type NotificationSettings,
} from "@/types";
import { getRepositories, SETTINGS_KEYS } from "@/database/database";
import { createJsonSettings } from "@/database/web/repositories";
import { rebuildReminders } from "@/services/notification.service";

const REVIEW_DISMISSED_PREFIX = "review_dismissed:";

interface SettingsState {
  app: AppSettings;
  notifications: NotificationSettings;
  /** Dates (YYYY-MM-DD) whose end-of-day review prompt was dismissed. */
  reviewDismissed: Record<string, boolean>;
  loaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  saveApp: (partial: Partial<AppSettings>) => Promise<void>;
  saveNotifications: (partial: Partial<NotificationSettings>) => Promise<void>;
  dismissReview: (date: string) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  app: DEFAULT_APP_SETTINGS,
  notifications: DEFAULT_NOTIFICATION_SETTINGS,
  reviewDismissed: {},
  loaded: false,
  error: null,

  async load() {
    try {
      const repos = await getRepositories();
      const json = createJsonSettings(repos.settings);
      const app = await json.get<AppSettings>(SETTINGS_KEYS.app, DEFAULT_APP_SETTINGS);
      const notifications = await json.get<NotificationSettings>(
        SETTINGS_KEYS.notifications,
        DEFAULT_NOTIFICATION_SETTINGS,
      );
      const all = await repos.settings.getAll();
      const reviewDismissed: Record<string, boolean> = {};
      for (const key of Object.keys(all)) {
        if (key.startsWith(REVIEW_DISMISSED_PREFIX)) {
          reviewDismissed[key.slice(REVIEW_DISMISSED_PREFIX.length)] = true;
        }
      }
      set({ app, notifications, reviewDismissed, loaded: true, error: null });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Failed to load settings." });
    }
  },

  async saveApp(partial) {
    const repos = await getRepositories();
    const json = createJsonSettings(repos.settings);
    const next = { ...get().app, ...partial };
    await json.set(SETTINGS_KEYS.app, next);
    set({ app: next });
  },

  async saveNotifications(partial) {
    const repos = await getRepositories();
    const json = createJsonSettings(repos.settings);
    const next = { ...get().notifications, ...partial };
    await json.set(SETTINGS_KEYS.notifications, next);
    set({ notifications: next });
    // Reconcile schedules after any reminder change (§13 rule 4).
    await rebuildReminders(repos, next);
  },

  async dismissReview(date) {
    const repos = await getRepositories();
    await repos.settings.set(`${REVIEW_DISMISSED_PREFIX}${date}`, "1");
    set({ reviewDismissed: { ...get().reviewDismissed, [date]: true } });
  },
}));
