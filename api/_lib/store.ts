import { query } from "./db";

/**
 * Server-side data access over the mt_* tables. Only the operations listed
 * here exist - the API endpoints validate store/action names against this
 * module, so no arbitrary SQL can be reached from the browser.
 */

export const STORES = [
  "medicines",
  "schedules",
  "intakes",
  "audit",
  "settings",
] as const;

export type Store = (typeof STORES)[number];

export function isStore(value: unknown): value is Store {
  return typeof value === "string" && (STORES as readonly string[]).includes(value);
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function safeId(value: unknown, label = "id"): string {
  const str = String(value ?? "");
  if (!str || str.length > 200) throw new Error(`Invalid ${label}.`);
  return str;
}

function safeDate(value: unknown, label = "date"): string {
  const str = String(value ?? "");
  if (!DATE_PATTERN.test(str)) throw new Error(`Invalid ${label}.`);
  return str;
}

// ---------- queries ----------

export async function storeQuery(
  store: Store,
  action: string,
  params: Record<string, string>,
): Promise<unknown> {
  switch (`${store}:${action}`) {
    case "medicines:all": {
      const rows = await query("SELECT data FROM mt_medicines ORDER BY updated_at ASC");
      return { rows: rows.map((r) => r.data) };
    }
    case "medicines:count": {
      const rows = await query("SELECT COUNT(*)::int AS n FROM mt_medicines");
      return { count: Number(rows[0]?.n ?? 0) };
    }
    case "schedules:all": {
      const rows = await query("SELECT data FROM mt_medicine_schedules ORDER BY id");
      return { rows: rows.map((r) => r.data) };
    }
    case "schedules:byMedicine": {
      const rows = await query(
        "SELECT data FROM mt_medicine_schedules WHERE medicine_id = $1 ORDER BY id",
        [safeId(params.medicineId, "medicineId")],
      );
      return { rows: rows.map((r) => r.data) };
    }
    case "intakes:all": {
      const rows = await query(
        "SELECT data FROM mt_intake_records ORDER BY data->>'scheduledDate', data->>'scheduledTime'",
      );
      return { rows: rows.map((r) => r.data) };
    }
    case "intakes:byDate": {
      const rows = await query(
        "SELECT data FROM mt_intake_records WHERE data->>'scheduledDate' = $1 ORDER BY data->>'scheduledTime'",
        [safeDate(params.date)],
      );
      return { rows: rows.map((r) => r.data) };
    }
    case "intakes:byRange": {
      const rows = await query(
        "SELECT data FROM mt_intake_records WHERE data->>'scheduledDate' >= $1 AND data->>'scheduledDate' <= $2 ORDER BY data->>'scheduledDate', data->>'scheduledTime'",
        [safeDate(params.from, "from"), safeDate(params.to, "to")],
      );
      return { rows: rows.map((r) => r.data) };
    }
    case "intakes:byMedicine": {
      const rows = await query(
        "SELECT data FROM mt_intake_records WHERE data->>'medicineId' = $1",
        [safeId(params.medicineId, "medicineId")],
      );
      return { rows: rows.map((r) => r.data) };
    }
    case "intakes:getByOccurrence": {
      const rows = await query(
        "SELECT data FROM mt_intake_records WHERE data->>'occurrenceId' = $1 LIMIT 1",
        [safeId(params.occurrenceId, "occurrenceId")],
      );
      return { row: rows[0]?.data ?? null };
    }
    case "intakes:get": {
      const rows = await query("SELECT data FROM mt_intake_records WHERE id = $1 LIMIT 1", [
        safeId(params.id),
      ]);
      return { row: rows[0]?.data ?? null };
    }
    case "audit:byRecord": {
      const rows = await query(
        "SELECT data FROM mt_audit_log WHERE data->>'recordId' = $1 ORDER BY created_at ASC",
        [safeId(params.recordId, "recordId")],
      );
      return { rows: rows.map((r) => r.data) };
    }
    case "settings:all": {
      const rows = await query("SELECT key, value FROM mt_application_settings");
      const values: Record<string, string> = {};
      for (const row of rows) values[String(row.key)] = String(row.value);
      return { values };
    }
    case "settings:get": {
      const rows = await query(
        "SELECT value FROM mt_application_settings WHERE key = $1",
        [safeId(params.key, "key")],
      );
      return { value: rows[0] ? String(rows[0].value) : null };
    }
    default:
      throw new Error(`Unsupported query ${store}:${action}`);
  }
}

// ---------- mutations ----------

export async function storeMutate(
  store: Store,
  op: string,
  payload: {
    row?: unknown;
    rows?: unknown[];
    id?: string;
    medicineId?: string;
    key?: string;
    value?: string;
  },
): Promise<void> {
  switch (`${store}:${op}`) {
    case "medicines:put": {
      const row = payload.row as { id: string } | undefined;
      if (!row?.id) throw new Error("Missing medicine row.");
      await query(
        `INSERT INTO mt_medicines (id, data, updated_at)
         VALUES ($1, $2, now())
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
        [row.id, JSON.stringify(row)],
      );
      return;
    }
    case "medicines:delete": {
      await query("DELETE FROM mt_medicines WHERE id = $1", [safeId(payload.id)]);
      return;
    }
    case "medicines:clear": {
      await query("DELETE FROM mt_medicines");
      return;
    }
    case "schedules:putMany": {
      for (const row of payload.rows ?? []) {
        const schedule = row as { id: string; medicineId: string };
        if (!schedule?.id || !schedule.medicineId) {
          throw new Error("Invalid schedule row.");
        }
        await query(
          `INSERT INTO mt_medicine_schedules (id, medicine_id, data)
           VALUES ($1, $2, $3)
           ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
          [schedule.id, schedule.medicineId, JSON.stringify(schedule)],
        );
      }
      return;
    }
    case "schedules:deleteByMedicine": {
      await query("DELETE FROM mt_medicine_schedules WHERE medicine_id = $1", [
        safeId(payload.medicineId, "medicineId"),
      ]);
      return;
    }
    case "schedules:clear": {
      await query("DELETE FROM mt_medicine_schedules");
      return;
    }
    case "intakes:put": {
      const row = payload.row as {
        id: string;
        occurrenceId?: string;
      } | undefined;
      if (!row?.id) throw new Error("Missing intake row.");
      if (row.occurrenceId) {
        const existing = await query(
          "SELECT id FROM mt_intake_records WHERE data->>'occurrenceId' = $1 LIMIT 1",
          [row.occurrenceId],
        );
        if (existing[0] && String(existing[0].id) !== row.id) {
          throw new Error("Duplicate intake record for occurrence");
        }
      }
      await query(
        `INSERT INTO mt_intake_records (id, data)
         VALUES ($1, $2)
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        [row.id, JSON.stringify(row)],
      );
      return;
    }
    case "intakes:delete": {
      await query("DELETE FROM mt_intake_records WHERE id = $1", [safeId(payload.id)]);
      return;
    }
    case "intakes:deleteByMedicine": {
      await query("DELETE FROM mt_intake_records WHERE data->>'medicineId' = $1", [
        safeId(payload.medicineId, "medicineId"),
      ]);
      return;
    }
    case "intakes:clear": {
      await query("DELETE FROM mt_intake_records");
      return;
    }
    case "audit:append": {
      const row = payload.row as { id: string } | undefined;
      if (!row?.id) throw new Error("Missing audit row.");
      await query(
        `INSERT INTO mt_audit_log (id, data)
         VALUES ($1, $2)
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        [row.id, JSON.stringify(row)],
      );
      return;
    }
    case "audit:clear": {
      await query("DELETE FROM mt_audit_log");
      return;
    }
    case "settings:set": {
      await query(
        `INSERT INTO mt_application_settings (key, value) VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [safeId(payload.key, "key"), String(payload.value ?? "")],
      );
      return;
    }
    case "settings:delete": {
      await query("DELETE FROM mt_application_settings WHERE key = $1", [
        safeId(payload.key, "key"),
      ]);
      return;
    }
    case "settings:clear": {
      await query("DELETE FROM mt_application_settings");
      return;
    }
    default:
      throw new Error(`Unsupported mutation ${store}:${op}`);
  }
}
