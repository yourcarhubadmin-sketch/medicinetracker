import initSqlJs, { type Database } from "sql.js";
import {
  MIGRATIONS,
  SCHEMA_VERSION,
} from "@/database/sqlite/schema";
import type { FileStore } from "@/database/file-store";
import type {
  AuditEntry,
  IntakeRecord,
  Medicine,
  MedicineSchedule,
} from "@/types";
import type {
  AuditRepository,
  IntakeRepository,
  MedicineRepository,
  Repositories,
  ScheduleRepository,
  SettingsRepository,
} from "@/database/repositories/types";

/**
 * SQLite repositories for the desktop build (§8). Runs the real SQLite
 * engine (sql.js/WebAssembly) and persists the file through a FileStore.
 */

type SqlValue = string | number | null;
type Row = Record<string, SqlValue>;

let sqlInstance: Awaited<ReturnType<typeof initSqlJs>> | null = null;

async function getSql(): Promise<Awaited<ReturnType<typeof initSqlJs>>> {
  if (!sqlInstance) {
    // Browser: sql-wasm.wasm ships in public/ (offline requirement, §12) and
    // is copied to www/ by the build; resolve it relative to the page.
    // Node (vitest): sql.js locates its wasm inside the package itself.
    sqlInstance = await initSqlJs(
      typeof window === "undefined" ? {} : { locateFile: () => "sql-wasm.wasm" },
    );
  }
  return sqlInstance;
}

function queryAll(db: Database, sql: string, params: SqlValue[] = []): Row[] {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: Row[] = [];
    while (stmt.step()) rows.push(stmt.getAsObject() as Row);
    return rows;
  } finally {
    stmt.free();
  }
}

function queryOne(db: Database, sql: string, params: SqlValue[] = []): Row | null {
  return queryAll(db, sql, params)[0] ?? null;
}

function run(db: Database, sql: string, params: SqlValue[] = []): void {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    stmt.step();
  } finally {
    stmt.free();
  }
}

// ---------- row mappers (spec §8 column names <-> domain objects) ----------

function medicineFromRow(row: Row): Medicine {
  return {
    id: String(row.id),
    name: String(row.name),
    genericName: row.generic_name == null ? undefined : String(row.generic_name),
    category: row.category == null ? undefined : String(row.category),
    strength: row.strength == null ? undefined : String(row.strength),
    form: String(row.form) as Medicine["form"],
    doseQuantity: row.dose_quantity == null ? undefined : String(row.dose_quantity),
    frequency: String(row.frequency) as Medicine["frequency"],
    startDate: row.start_date == null ? undefined : String(row.start_date),
    endDate: row.end_date == null ? undefined : String(row.end_date),
    durationLabel: row.duration_label == null ? undefined : String(row.duration_label),
    instructions: row.instructions == null ? undefined : String(row.instructions),
    status: String(row.status) as Medicine["status"],
    verified: Number(row.verified) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function scheduleFromRow(row: Row): MedicineSchedule {
  return {
    id: String(row.id),
    medicineId: String(row.medicine_id),
    time: String(row.scheduled_time),
    doseQuantity: row.dose_quantity == null ? undefined : String(row.dose_quantity),
    enabled: Number(row.enabled) === 1,
  };
}

function recordFromRow(row: Row): IntakeRecord {
  return {
    id: String(row.id),
    occurrenceId: row.occurrence_id == null ? undefined : String(row.occurrence_id),
    medicineId: String(row.medicine_id),
    scheduleId: row.schedule_id == null ? undefined : String(row.schedule_id),
    scheduledDate: String(row.scheduled_date),
    scheduledTime: String(row.scheduled_time),
    actualDatetime: row.actual_datetime == null ? undefined : String(row.actual_datetime),
    status: String(row.status) as IntakeRecord["status"],
    notes: row.notes == null ? undefined : String(row.notes),
    source: String(row.source) as IntakeRecord["source"],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function auditFromRow(row: Row): AuditEntry {
  return {
    id: String(row.id),
    recordId: String(row.record_id),
    occurrenceId: row.occurrence_id == null ? undefined : String(row.occurrence_id),
    previousStatus: String(row.previous_status) as AuditEntry["previousStatus"],
    newStatus: String(row.new_status) as AuditEntry["newStatus"],
    changedAt: String(row.changed_at),
    note: row.note == null ? undefined : String(row.note),
  };
}

// ---------- repositories ----------

function createSqliteMedicineRepository(db: Database): MedicineRepository {
  return {
    async getAll() {
      return queryAll(db, "SELECT * FROM medicines ORDER BY name").map(medicineFromRow);
    },
    async get(id) {
      const row = queryOne(db, "SELECT * FROM medicines WHERE id = ?", [id]);
      return row ? medicineFromRow(row) : null;
    },
    async put(medicine) {
      run(
        db,
        `INSERT INTO medicines
          (id, name, generic_name, category, strength, form, dose_quantity, frequency,
           start_date, end_date, duration_label, instructions, status, verified, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name=excluded.name, generic_name=excluded.generic_name, category=excluded.category,
           strength=excluded.strength, form=excluded.form, dose_quantity=excluded.dose_quantity,
           frequency=excluded.frequency, start_date=excluded.start_date, end_date=excluded.end_date,
           duration_label=excluded.duration_label, instructions=excluded.instructions,
           status=excluded.status, verified=excluded.verified, updated_at=excluded.updated_at`,
        [
          medicine.id, medicine.name, medicine.genericName ?? null, medicine.category ?? null,
          medicine.strength ?? null, medicine.form, medicine.doseQuantity ?? null,
          medicine.frequency, medicine.startDate ?? null, medicine.endDate ?? null,
          medicine.durationLabel ?? null, medicine.instructions ?? null, medicine.status,
          medicine.verified ? 1 : 0, medicine.createdAt, medicine.updatedAt,
        ],
      );
    },
    async delete(id) {
      run(db, "DELETE FROM medicines WHERE id = ?", [id]);
    },
    async count() {
      const row = queryOne(db, "SELECT COUNT(*) AS n FROM medicines");
      return Number(row?.n ?? 0);
    },
    async clear() {
      run(db, "DELETE FROM medicines");
    },
  };
}

function createSqliteScheduleRepository(db: Database): ScheduleRepository {
  return {
    async getAll() {
      return queryAll(
        db,
        "SELECT * FROM medicine_schedules ORDER BY scheduled_time",
      ).map(scheduleFromRow);
    },
    async getByMedicine(medicineId) {
      return queryAll(
        db,
        "SELECT * FROM medicine_schedules WHERE medicine_id = ? ORDER BY scheduled_time",
        [medicineId],
      ).map(scheduleFromRow);
    },
    async putMany(schedules) {
      for (const schedule of schedules) {
        run(
          db,
          `INSERT INTO medicine_schedules (id, medicine_id, scheduled_time, dose_quantity, enabled)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             medicine_id=excluded.medicine_id, scheduled_time=excluded.scheduled_time,
             dose_quantity=excluded.dose_quantity, enabled=excluded.enabled`,
          [
            schedule.id, schedule.medicineId, schedule.time,
            schedule.doseQuantity ?? null, schedule.enabled ? 1 : 0,
          ],
        );
      }
    },
    async deleteByMedicine(medicineId) {
      run(db, "DELETE FROM medicine_schedules WHERE medicine_id = ?", [medicineId]);
    },
    async clear() {
      run(db, "DELETE FROM medicine_schedules");
    },
  };
}

function createSqliteIntakeRepository(db: Database): IntakeRepository {
  const insert = (record: IntakeRecord) => {
    run(
      db,
      `INSERT INTO intake_records
        (id, occurrence_id, medicine_id, schedule_id, scheduled_date, scheduled_time,
         actual_datetime, status, notes, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         status=excluded.status, actual_datetime=excluded.actual_datetime,
         notes=excluded.notes, updated_at=excluded.updated_at`,
      [
        record.id, record.occurrenceId ?? null, record.medicineId, record.scheduleId ?? null,
        record.scheduledDate, record.scheduledTime, record.actualDatetime ?? null,
        record.status, record.notes ?? null, record.source, record.createdAt, record.updatedAt,
      ],
    );
  };
  return {
    async get(id) {
      const row = queryOne(db, "SELECT * FROM intake_records WHERE id = ?", [id]);
      return row ? recordFromRow(row) : null;
    },
    async getByOccurrence(occurrenceId) {
      const row = queryOne(
        db,
        "SELECT * FROM intake_records WHERE occurrence_id = ?",
        [occurrenceId],
      );
      return row ? recordFromRow(row) : null;
    },
    async getByDate(date) {
      return queryAll(
        db,
        "SELECT * FROM intake_records WHERE scheduled_date = ? ORDER BY scheduled_time",
        [date],
      ).map(recordFromRow);
    },
    async getByRange(from, to) {
      return queryAll(
        db,
        "SELECT * FROM intake_records WHERE scheduled_date >= ? AND scheduled_date <= ? ORDER BY scheduled_date, scheduled_time",
        [from, to],
      ).map(recordFromRow);
    },
    async getByMedicine(medicineId) {
      return queryAll(
        db,
        "SELECT * FROM intake_records WHERE medicine_id = ? ORDER BY scheduled_date DESC",
        [medicineId],
      ).map(recordFromRow);
    },
    async delete(id) {
      run(db, "DELETE FROM intake_records WHERE id = ?", [id]);
    },
    async deleteByMedicine(medicineId) {
      run(db, "DELETE FROM intake_records WHERE medicine_id = ?", [medicineId]);
    },
    async put(record) {
      // Preserve the unique-occurrence guarantee of the IndexedDB index (§8.6):
      // same id may update itself, a different id with the same occurrence may not.
      if (record.occurrenceId) {
        const existing = queryOne(
          db,
          "SELECT id FROM intake_records WHERE occurrence_id = ?",
          [record.occurrenceId],
        );
        if (existing && String(existing.id) !== record.id) {
          throw new Error("Duplicate intake record for occurrence");
        }
      }
      insert(record);
    },
    async clear() {
      run(db, "DELETE FROM intake_records");
    },
  };
}

function createSqliteAuditRepository(db: Database): AuditRepository {
  return {
    async append(entry) {
      run(
        db,
        `INSERT INTO audit_log (id, record_id, occurrence_id, previous_status, new_status, changed_at, note)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          entry.id, entry.recordId, entry.occurrenceId ?? null,
          entry.previousStatus, entry.newStatus, entry.changedAt, entry.note ?? null,
        ],
      );
    },
    async getByRecord(recordId) {
      return queryAll(
        db,
        "SELECT * FROM audit_log WHERE record_id = ? ORDER BY changed_at",
        [recordId],
      ).map(auditFromRow);
    },
    async clear() {
      run(db, "DELETE FROM audit_log");
    },
  };
}

function createSqliteSettingsRepository(db: Database): SettingsRepository {
  return {
    async get(key) {
      const row = queryOne(
        db,
        "SELECT value FROM application_settings WHERE key = ?",
        [key],
      );
      return row ? String(row.value) : undefined;
    },
    async set(key, value) {
      run(
        db,
        `INSERT INTO application_settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
        [key, value],
      );
    },
    async delete(key) {
      run(db, "DELETE FROM application_settings WHERE key = ?", [key]);
    },
    async getAll() {
      const rows = queryAll(db, "SELECT key, value FROM application_settings");
      return Object.fromEntries(rows.map((row) => [String(row.key), String(row.value)]));
    },
    async clear() {
      run(db, "DELETE FROM application_settings");
    },
  };
}

// ---------- open + persist ----------

export interface SqliteHandle {
  repos: Repositories;
  /** Flush the database bytes through the FileStore now. */
  flush: () => Promise<void>;
}

/**
 * Open (or create) the desktop SQLite database, run forward migrations and
 * return repositories plus a flush handle. Mutations are persisted with a
 * short debounce; call flush() on app unload.
 */
export async function openSqliteDatabase(fileStore: FileStore): Promise<SqliteHandle> {
  const SQL = await getSql();
  const existing = await fileStore.read();
  const db = existing && existing.length > 0 ? new SQL.Database(existing) : new SQL.Database();

  // Forward migrations (§8.6).
  let currentVersion = 0;
  try {
    const versionRow = queryOne(db, "SELECT version FROM schema_version");
    if (versionRow) currentVersion = Number(versionRow.version);
  } catch {
    // Fresh database - schema_version does not exist yet.
    currentVersion = 0;
  }
  for (const migration of MIGRATIONS) {
    if (migration.version > currentVersion) {
      db.run(migration.sql);
    }
  }
  run(db, "DELETE FROM schema_version");
  run(db, "INSERT INTO schema_version (version) VALUES (?)", [SCHEMA_VERSION]);

  // Debounced persistence: batch bursts of mutations into one file write.
  let pending: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const flush = async () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (pending) {
      await pending;
      return;
    }
    pending = fileStore.write(db.export());
    try {
      await pending;
    } finally {
      pending = null;
    }
  };
  const schedulePersist = () => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      void flush();
    }, 400);
  };

  // Wrap every mutation with a persist schedule.
  const repos: Repositories = {
    medicines: createSqliteMedicineRepository(db),
    schedules: createSqliteScheduleRepository(db),
    intakes: createSqliteIntakeRepository(db),
    audit: createSqliteAuditRepository(db),
    settings: createSqliteSettingsRepository(db),
  };
  const wrapped: Repositories = {
    medicines: { ...repos.medicines, put: track(repos.medicines.put, schedulePersist), delete: track(repos.medicines.delete, schedulePersist), clear: track(repos.medicines.clear, schedulePersist) },
    schedules: { ...repos.schedules, putMany: track(repos.schedules.putMany, schedulePersist), deleteByMedicine: track(repos.schedules.deleteByMedicine, schedulePersist), clear: track(repos.schedules.clear, schedulePersist) },
    intakes: { ...repos.intakes, put: track(repos.intakes.put, schedulePersist), delete: track(repos.intakes.delete, schedulePersist), deleteByMedicine: track(repos.intakes.deleteByMedicine, schedulePersist), clear: track(repos.intakes.clear, schedulePersist) },
    audit: { ...repos.audit, append: track(repos.audit.append, schedulePersist), clear: track(repos.audit.clear, schedulePersist) },
    settings: { ...repos.settings, set: track(repos.settings.set, schedulePersist), delete: track(repos.settings.delete, schedulePersist), clear: track(repos.settings.clear, schedulePersist) },
  };

  if (currentVersion < SCHEMA_VERSION) {
    await flush(); // persist freshly-created schema
  }

  return { repos: wrapped, flush };
}

function track<T extends unknown[]>(
  fn: (...args: T) => Promise<void>,
  schedulePersist: () => void,
): (...args: T) => Promise<void> {
  return async (...args: T) => {
    await fn(...args);
    schedulePersist();
  };
}
