# Ammi Jee – Medication Tracker

## Complete Software Development Specification

**Document version:** 1.0
**Date:** 31 December 2026
**Application type:** Offline-first medication tracking application
**Target platforms:** Android, Web and Windows Desktop
**Primary user:** Ammi Jee
**Internet requirement:** None

# 1. Project Overview

Develop a lightweight, simple and reliable medication tracking application that helps a patient and family members monitor daily medicine intake. Make it universal medicine tracker, however use medicines in readme.md for starters.

The application will maintain a local database of prescribed medicines, schedule medication reminders, record medicine consumption, and display historical consumption records.

The application must operate entirely offline.

There must be no mandatory:

- User registration.
- Login or authentication server.
- Cloud database.
- Internet connection.
- External API.
- Subscription or third-party service.

All patient records and medication history must remain on the local device.

## 1.1 Primary objectives

1. Display today's medication schedule.
2. Send notifications when medicine is due.
3. Allow users to record whether a medicine was taken.
4. Display previous days' medication consumption on the main screen.
5. Track missed and pending doses.
6. Support medicines with different treatment durations.
7. Allow medicines to be added, edited, paused or discontinued.
8. Maintain a complete historical medication record.
9. Provide a simple interface suitable for elderly users.

# 2. Technology Stack

Use a shared TypeScript codebase.

| Component                | Technology                    |
| ------------------------ | ----------------------------- |
| Frontend                 | React                         |
| Language                 | TypeScript                    |
| Build system             | Vite                          |
| UI styling               | Tailwind CSS                  |
| UI components            | shadcn/ui                     |
| Icons                    | Lucide                        |
| State management         | Zustand                       |
| Form validation          | Zod                           |
| Android packaging        | Capacitor                     |
| Desktop packaging        | Electron                      |
| Web storage              | IndexedDB                     |
| Android storage          | SQLite via Capacitor SQLite   |
| Desktop storage          | SQLite                        |
| Notifications (Android)  | Capacitor Local Notifications |
| Notifications (Electron) | Electron Notification API     |
| Date handling            | date-fns                      |
| Charts                   | Recharts                      |
| Testing                  | Vitest + Playwright           |

### Architecture

Use a single React frontend with platform-specific adapters.

```
                 React + TypeScript
                         |
                    Shared UI
                         |
                 Application Services
                         |
                 Repository Interface
                         |
          +--------------+--------------+
          |              |              |
       Web App        Android        Electron
          |              |              |
       IndexedDB       SQLite         SQLite
                         |
                  Local Notifications
```

The application must not depend on remote services.

### Platform targets

- Web: Installable offline-capable web application.
- Android: Capacitor-generated native APK.
- Windows: Electron desktop application.

Capacitor is the Android wrapper, while Electron is the Windows desktop wrapper. They should not be combined into one runtime.

# 3. Application Interface

Use a clean, minimal interface.

## 3.1 Design principles

- Large readable text.
- Large buttons.
- High contrast.
- Minimal navigation.
- No unnecessary animations.
- No complicated dashboards.
- Clear medicine status indicators.
- Comfortable touch targets.
- Responsive layout for mobile and desktop.

Use a light theme by default.

Suggested color semantics:

| Status  | Color  |
| ------- | ------ |
| Taken   | Green  |
| Pending | Blue   |
| Missed  | Red    |
| Skipped | Grey   |
| Due now | Orange |

## 3.2 Main navigation

Keep only four primary sections:

1. Home
2. Medicines
3. History
4. Settings

On mobile, use a bottom navigation bar.

On desktop, use a small sidebar.

# 4. Home Dashboard

The home page is the most important part of the application.

It should show today's medicine consumption and the consumption history of previous days without requiring the user to open another screen.

## 4.1 Dashboard layout

### Header

- Patient name: Ammi Jee
- Current date
- Current day
- Notification status

### Daily summary

Display three prominent counters:

- Taken
- Pending
- Missed

Also display a daily completion percentage.

Formula:

Completion percentage = (Taken doses / Total scheduled doses) × 100

Exclude SOS medicines from scheduled-dose calculations unless an actual as-needed dose is recorded.

### Today's medicines

Display medicine cards grouped by scheduled time.

Each card should contain:

- Medicine name.
- Strength.
- Scheduled time.
- Dose quantity.
- Status.
- Mark as Taken button.

Example:

```
TODAY

31 December 2026

+----------------------------------+
| Daily Progress                   |
|                                  |
|       3 / 6                      |
|       50% completed              |
|                                  |
| Taken: 3   Pending: 2   Missed: 1|
+----------------------------------+

MORNING

+----------------------------------+
| Thyroxine 50 µg                  |
| 1 tablet                         |
| 08:00 AM                         |
|                                  |
| [ MARK AS TAKEN ]                |
+----------------------------------+

+----------------------------------+
| Valtec 160 mg                    |
| 1 tablet                         |
| 09:00 AM                         |
|                                  |
| [ MARK AS TAKEN ]                |
+----------------------------------+

EVENING

+----------------------------------+
| Actiflor sachet                  |
| 1 sachet                         |
| 08:00 PM                         |
|                                  |
| [ MARK AS TAKEN ]                |
+----------------------------------+
```

Times above are illustrative UI examples, not confirmed prescription instructions.

## 4.2 Past days consumption

Directly below today's schedule, display a horizontal seven-day history.

Example:

```
PREVIOUS DAYS

       MON  TUE  WED  THU  FRI  SAT  SUN

       100% 85%  100% 70%  90%  100% 50%

        ●    ◐    ●    ◐    ●    ●    ◐
```

Each day should have:

- Date.
- Total scheduled doses.
- Taken doses.
- Missed doses.
- Completion percentage.

Tapping a day opens its detailed consumption record.

Provide a button to view older history.

Important: A day with no recorded activity must not automatically be interpreted as a day with all medicines missed. Distinguish unrecorded days from confirmed missed doses.

## 4.3 Weekly consumption chart

Display a simple seven-day bar chart.

- X-axis: Dates.
- Y-axis: Consumption percentage.
- Green: Taken.
- Red: Missed.

Keep this chart compact.

# 5. Medicine Management

The Medicines section should display all currently active medicines.

Each medicine must have the following fields:

| Field           | Description                    |
| --------------- | ------------------------------ |
| Medicine ID     | Unique identifier              |
| Medicine name   | Brand name                     |
| Generic name    | Optional generic name          |
| Strength        | 20 mg, 500 mg, etc.            |
| Form            | Tablet, capsule, syrup, sachet |
| Dose quantity   | Number of tablets or amount    |
| Frequency       | Daily, twice daily, SOS, etc.  |
| Scheduled times | One or more daily times        |
| Start date      | Treatment starting date        |
| End date        | Treatment ending date          |
| Duration        | Treatment duration             |
| Instructions    | Additional notes               |
| Active status   | Active, paused, discontinued   |

## 5.1 Medicine operations

Users should be able to:

- Add a medicine.
- Edit medicine details.
- Change scheduled times.
- Pause a medicine.
- Resume a medicine.
- Discontinue a medicine.
- View medicine history.

Do not delete medicines that have existing intake records. Archive them instead.

## 5.2 Frequency support

Support these frequency types:

1. Once daily.
2. Twice daily.
3. Three times daily.
4. Four times daily.
5. Custom schedule.
6. SOS (as required).

For custom schedules, allow the user to select individual reminder times.

For SOS medicines, do not generate routine reminders. Allow the user to record an actual intake manually.

# 6. Medication Reminders and Notifications

This is a core feature.

The application must send local notifications even when the app is not open.

## 6.1 Notification behavior

When a medicine is due, display a notification.

Example:

**Title:** Medicine Reminder

**Message:** It is time to take Valtec 160 mg.

Provide an option to open the application.

The notification should not automatically mark a medicine as taken.

The user must confirm intake inside the application.

## 6.2 Notification configuration

Settings should include:

- Enable/disable reminders.
- Reminder sound.
- Vibration.
- Reminder time.
- Repeat reminder interval.
- Quiet hours.
- Individual medicine notification control.

Suggested default:

- One notification at the scheduled time.
- One optional follow-up reminder after 30 minutes.
- No repeated reminders after the dose has been marked taken.

Do not automatically mark a dose missed merely because the notification was dismissed.

## 6.3 Android implementation

Use Capacitor Local Notifications.

Required functionality:

- Request notification permissions.
- Schedule local notifications.
- Cancel scheduled notifications.
- Reschedule notifications after medicine changes.
- Rebuild notification schedules after application startup.
- Handle notification taps.
- Handle device reboot and application updates.

Use stable notification identifiers associated with medicine and dose occurrence.

Handle Android notification permission requirements, Android 13+ notification permission, and Android 12+ exact alarm restrictions where applicable.

Do not assume exact alarms are always available. Provide an appropriate fallback and explain reminder reliability in settings.

The application must work without Firebase or any push notification service.

## 6.4 Electron implementation

Use Electron's native Notification API.

Schedule reminders while the desktop application is running.

If background reminders are required after the window is closed, implement a background tray process.

# 7. Intake Tracking

Every scheduled medicine occurrence must have an independent intake record.

## 7.1 Dose status

Support four states:

- Pending
- Taken
- Missed
- Skipped

## 7.2 Recording intake

When the user taps Mark as Taken:

1. Save the intake event.
2. Record the actual time.
3. Change the status to Taken.
4. Cancel the corresponding pending reminder.
5. Update today's dashboard.
6. Update the weekly history.

## 7.3 Recording missed doses

A scheduled dose should become eligible for missed status after its configured grace period.

However, the application should not silently assume that an unrecorded dose was definitely missed.

At the end of the day, display a prompt:

"Some medicines have not been recorded today. Would you like to review them?"

The user can then confirm missed doses or leave them unconfirmed.

## 7.4 Editing historical records

Allow authorized local users to correct an intake record.

Keep an audit trail containing:

- Original status.
- Updated status.
- Modification timestamp.

Never silently erase historical intake information.

# 8. Database Design

Use SQLite as the primary native database.

Use IndexedDB for the browser implementation through the same repository interface.

## 8.1 medicines

```
CREATE TABLE medicines (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    generic_name TEXT,
    strength TEXT,
    form TEXT,
    dose_quantity TEXT,
    frequency TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT,
    instructions TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
```

## 8.2 medicine_schedules

```
CREATE TABLE medicine_schedules (
    id TEXT PRIMARY KEY,
    medicine_id TEXT NOT NULL,
    scheduled_time TEXT NOT NULL,
    dose_quantity TEXT,
    enabled INTEGER DEFAULT 1,
    FOREIGN KEY (medicine_id)
        REFERENCES medicines(id)
);
```

## 8.3 intake_records

```
CREATE TABLE intake_records (
    id TEXT PRIMARY KEY,
    medicine_id TEXT NOT NULL,
    schedule_id TEXT,
    scheduled_datetime TEXT,
    actual_datetime TEXT,
    status TEXT NOT NULL,
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (medicine_id)
        REFERENCES medicines(id)
);
```

## 8.4 notification_settings

```
CREATE TABLE notification_settings (
    id INTEGER PRIMARY KEY,
    enabled INTEGER DEFAULT 1,
    sound_enabled INTEGER DEFAULT 1,
    vibration_enabled INTEGER DEFAULT 1,
    followup_enabled INTEGER DEFAULT 0,
    followup_minutes INTEGER DEFAULT 30,
    quiet_hours_enabled INTEGER DEFAULT 0,
    quiet_start TEXT,
    quiet_end TEXT
);
```

## 8.5 application_settings

```
CREATE TABLE application_settings (
    key TEXT PRIMARY KEY,
    value TEXT
);
```

## 8.6 Database requirements

- Use database transactions for intake operations.
- Enable foreign key constraints.
- Use database migrations.
- Store timestamps consistently.
- Use local timezone for displayed medication schedules.
- Prevent duplicate dose records.
- Preserve history when medicine details change.
- Never overwrite historical records when changing a medicine schedule.

Use a unique dose occurrence identifier to prevent duplicate records when reminders are rescheduled.

# 9. Initial Medicine Data

Prepopulate the application using the previously transcribed prescription.

**Patient:** Ammi Jee

**Prescription transcription date:** 31 December 2026

| Medicine      | Strength      | Frequency transcribed       | Duration       |
| ------------- | ------------- | --------------------------- | -------------- |
| NT-TOX        | 500 mg        | 1+1                         | Appears 2 days |
| Entamizole DS | Not specified | 1+1                         | Appears 3 days |
| Spasfon       | 40 mg*        | 1+1                         | 10 days        |
| Imodium       | 2 mg          | SOS                         | As required    |
| Risek         | 20 mg         | Once daily                  | 10 days        |
| Actiflor      | Sachet        | 1+1                         | 10 days        |
| Fexet         | 60 mg         | Once daily                  | 10 days        |
| Cosome-E      | Syrup         | Three times daily*          | 10 days        |
| Norvasc       | 5 mg          | Unclear; HS appears written | 30 days        |
| Valtec        | 160 mg        | Once daily                  | 30 days        |
| Thyroxine     | 50 µg*        | Once daily                  | 30 days        |

### Important initialization rule

The application must NOT automatically convert the above transcription into active medication reminders.

The following details require confirmation with the treating doctor or pharmacist:

- Actual start date of treatment.
- NT-TOX and Entamizole durations.
- Spasfon brand and strength.
- Cosome-E dose and frequency.
- Norvasc timing and frequency.
- Thyroxine strength and unit.

The actual administration times must also be entered or confirmed.

Store these medicines initially as draft/unverified records.

Only activate medication schedules after confirmation.

Do not infer dose quantities or medication timings from frequency notation alone.

# 10. History Screen

Provide a calendar-based history interface.

When a user selects a date, show:

- All scheduled medicines.
- Recorded intake times.
- Taken medicines.
- Missed medicines.
- Skipped medicines.
- Unconfirmed doses.

Example:

```
30 December 2026

Daily completion: 85%

MORNING
✓ Risek 20 mg
✓ Valtec 160 mg
✗ Thyroxine 50 µg

AFTERNOON
✓ Fexet 60 mg

EVENING
✓ Actiflor sachet
○ Pending: Other medicine
```

Allow navigation between dates.

Provide monthly and weekly summaries.

# 11. Backup and Restore

Although the application is offline, users must be able to protect their records.

Implement:

### Export

Export all application data into a JSON backup file.

Include:

- Medicines.
- Schedules.
- Intake records.
- Settings.
- Historical information.

### Import

Allow users to restore a previous JSON backup.

Before importing:

- Validate the backup structure.
- Check the backup version.
- Ask for confirmation.
- Prevent accidental data loss.

Also provide CSV export of medication history.

No cloud synchronization is required.

# 12. Privacy and Security

All medical information stays on the local device.

Requirements:

- No analytics tracking.
- No advertising.
- No telemetry.
- No external API requests.
- No remote fonts or assets.
- No automatic data upload.
- No third-party tracking scripts.

The app should continue working in airplane mode.

Provide an optional application PIN lock.

The PIN should be stored as a secure hash, not plaintext.

# 13. Notification and Scheduling Reliability

This section is particularly important for Android.

Android may restrict background execution and exact alarms.

Implement:

1. Native local notification scheduling.
2. Notification permission management.
3. Schedule reconciliation at app startup.
4. Schedule reconciliation after medication changes.
5. Re-register reminders after device reboot.
6. Handle application updates.
7. Handle timezone changes.
8. Handle daylight-saving changes where applicable.
9. Prevent duplicate reminders.
10. Handle notification permission revocation.

The database must remain the source of truth.

Notifications are only reminders; they are not proof of medicine consumption.

The system must not rely on JavaScript timers or an open browser tab for Android reminders.

# 14. Suggested Project Structure

```
ammi-jee-tracker/
│
├── src/
│   ├── app/
│   │   ├── App.tsx
│   │   ├── router.tsx
│   │   └── providers/
│   │
│   ├── components/
│   │   ├── MedicineCard.tsx
│   │   ├── DailySummary.tsx
│   │   ├── WeeklyHistory.tsx
│   │   ├── IntakeButton.tsx
│   │   ├── StatusBadge.tsx
│   │   └── Navigation.tsx
│   │
│   ├── pages/
│   │   ├── Home.tsx
│   │   ├── Medicines.tsx
│   │   ├── MedicineDetails.tsx
│   │   ├── History.tsx
│   │   └── Settings.tsx
│   │
│   ├── services/
│   │   ├── medication.service.ts
│   │   ├── intake.service.ts
│   │   ├── schedule.service.ts
│   │   ├── notification.service.ts
│   │   └── backup.service.ts
│   │
│   ├── database/
│   │   ├── schema/
│   │   ├── migrations/
│   │   ├── repositories/
│   │   └── database.ts
│   │
│   ├── adapters/
│   │   ├── web/
│   │   ├── android/
│   │   └── electron/
│   │
│   ├── stores/
│   ├── hooks/
│   ├── types/
│   ├── utils/
│   └── styles/
│
├── android/
├── electron/
├── public/
├── tests/
│
├── capacitor.config.ts
├── package.json
├── tsconfig.json
└── vite.config.ts
```

# 15. Application Behavior and Business Rules

These rules must be implemented consistently.

1. A medicine is only scheduled between its confirmed start and end dates.
2. Changing a medicine schedule must not rewrite previous intake records.
3. Marking a dose as taken must immediately update the dashboard.
4. Marking a dose as taken must cancel its outstanding reminder.
5. SOS medicines must not generate routine reminders.
6. Duplicate intake events must be prevented.
7. A medicine can have multiple daily scheduled doses.
8. A medicine can be paused without losing its history.
9. Missed and unconfirmed doses must be distinguishable.
10. A notification dismissal must not count as medicine consumption.
11. Historical completion percentages must be calculated using the schedule applicable on that particular date.
12. A day without a confirmed schedule or records must not be counted as 0% compliance.
13. The application must not recommend taking an additional dose when one has been missed.
14. All data must remain available without internet access.

# 16. Testing Requirements

## Functional testing

- Add a medicine.
- Edit a medicine.
- Pause and resume a medicine.
- Schedule multiple daily doses.
- Record medicine intake.
- Record missed doses.
- Record SOS medicine intake.
- Review historical consumption.
- Export and restore backups.

## Notification testing

- Notification arrives at the scheduled time.
- Notification works when the app is closed.
- Notification works after reboot.
- Notification is cancelled after intake.
- No duplicate notifications.
- Notifications work without internet.
- Permission-denied behavior is handled properly.

## Data testing

- Data survives application restart.
- Data survives device restart.
- No duplicate dose records.
- Historical records remain intact after medicine edits.
- Backup and restore produce consistent results.

## Usability testing

- Large text is readable.
- Buttons are easy to tap.
- Main dashboard is understandable without training.
- Daily intake can be recorded in one or two taps.
- No unnecessary navigation.

# 17. Development Phases

## Phase 1 – Core application

- Project setup.
- React interface.
- Database implementation.
- Medicine management.
- Daily dashboard.
- Intake tracking.
- Historical consumption.

## Phase 2 – Android notifications

- Capacitor integration.
- Local notification scheduling.
- Permission management.
- Background reminder handling.
- Reboot handling.
- Notification cancellation.

## Phase 3 – Offline and backup

- Offline web support.
- JSON export/import.
- CSV history export.
- Database migration support.

## Phase 4 – Desktop

- Electron integration.
- SQLite storage.
- Desktop notifications.
- Windows packaging.

## Phase 5 – Final testing

- Functional testing.
- Notification reliability testing.
- Offline testing.
- Data integrity testing.
- Android APK generation.

# 18. Final Deliverables

The completed project should include:

1. Complete TypeScript source code.
2. React frontend.
3. Android Capacitor project.
4. Installable Android APK.
5. Electron desktop application.
6. Offline web build.
7. SQLite database schema and migrations.
8. Notification scheduling implementation.
9. Backup and restore functionality.
10. Automated tests.
11. README with installation instructions.
12. Build and deployment instructions.

# 19. Definition of Done

The project is considered complete when:

- The application installs on Android.
- The application works without internet.
- Medicines can be added and managed.
- Scheduled notifications arrive when the application is closed.
- Intake can be recorded with one tap.
- The home page displays previous days' consumption.
- Historical records remain accurate.
- The application survives device restarts without losing data.
- Backup and restore work.
- No external service is required.

**Development priority:** Reliability of medication reminders, accuracy of intake records, and simplicity of the home dashboard take priority over additional features.