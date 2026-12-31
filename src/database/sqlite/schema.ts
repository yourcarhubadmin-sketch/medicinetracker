/**
 * SQLite schema for the Electron desktop build (DevDocument.md §8).
 * Table and column names follow the spec's SQLite design (§8.1-§8.5),
 * plus the audit_log required by §7.4.
 *
 * The desktop build runs the real SQLite engine compiled to WebAssembly
 * (sql.js) and persists the database file to the Electron userData folder.
 */
export const SCHEMA_VERSION = 1;

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS schema_version (
    version INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS medicines (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    generic_name TEXT,
    category TEXT,
    strength TEXT,
    form TEXT NOT NULL,
    dose_quantity TEXT,
    frequency TEXT NOT NULL,
    start_date TEXT,
    end_date TEXT,
    duration_label TEXT,
    instructions TEXT,
    status TEXT NOT NULL,
    verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS medicine_schedules (
    id TEXT PRIMARY KEY,
    medicine_id TEXT NOT NULL REFERENCES medicines(id),
    scheduled_time TEXT NOT NULL,
    dose_quantity TEXT,
    enabled INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_schedules_medicine
    ON medicine_schedules(medicine_id);

CREATE TABLE IF NOT EXISTS intake_records (
    id TEXT PRIMARY KEY,
    occurrence_id TEXT UNIQUE,
    medicine_id TEXT NOT NULL REFERENCES medicines(id),
    schedule_id TEXT,
    scheduled_date TEXT NOT NULL,
    scheduled_time TEXT NOT NULL,
    actual_datetime TEXT,
    status TEXT NOT NULL,
    notes TEXT,
    source TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_intakes_date ON intake_records(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_intakes_medicine ON intake_records(medicine_id);

CREATE TABLE IF NOT EXISTS audit_log (
    id TEXT PRIMARY KEY,
    record_id TEXT NOT NULL,
    occurrence_id TEXT,
    previous_status TEXT NOT NULL,
    new_status TEXT NOT NULL,
    changed_at TEXT NOT NULL,
    note TEXT
);
CREATE INDEX IF NOT EXISTS idx_audit_record ON audit_log(record_id);

CREATE TABLE IF NOT EXISTS application_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

-- Spec §8.4; the app currently stores notification settings as JSON under
-- application_settings so web and desktop share one settings format. The
-- table exists for schema parity and future per-column queries.
CREATE TABLE IF NOT EXISTS notification_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    enabled INTEGER DEFAULT 1,
    sound_enabled INTEGER DEFAULT 1,
    vibration_enabled INTEGER DEFAULT 1,
    followup_enabled INTEGER DEFAULT 0,
    followup_minutes INTEGER DEFAULT 30,
    quiet_hours_enabled INTEGER DEFAULT 0,
    quiet_start TEXT,
    quiet_end TEXT
);
`;

/** Simple forward-only migrations keyed on schema_version. */
export const MIGRATIONS: Array<{ version: number; sql: string }> = [
  { version: 1, sql: SCHEMA_SQL },
];
