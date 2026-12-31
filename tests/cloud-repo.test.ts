import { describe, expect, it, afterEach } from "vitest";
import { createCloudRepositories } from "@/database/cloud/repositories";
import { TEST_DATE, makeMedicine, makeSchedule } from "./helpers";
import { recordTaken } from "@/services/intake.service";
import { getDosesForDate } from "@/services/schedule.service";

/**
 * Minimal fake /api backend (in-memory) mirroring the serverless endpoints'
 * semantics, so the cloud repository mapping is testable without a live
 * deployment.
 */
interface FakeRow {
  id: string;
  data: unknown;
  medicine_id?: string;
  key?: string;
  value?: string;
}

type Tables = Record<string, FakeRow[]>;

function emptyTables(): Tables {
  return {
    medicines: [],
    medicine_schedules: [],
    intake_records: [],
    audit_log: [],
    application_settings: [],
  };
}

function makeFakeApi(tables: Tables) {
  return async function fakeFetch(
    url: string,
    init?: { method?: string; body?: string },
  ): Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }> {
    const json = (payload: unknown) => ({
      ok: true,
      status: 200,
      json: async () => payload,
    });

    // API store names -> table keys in the fake DB
    const TABLE_KEY: Record<string, string> = {
      medicines: "medicines",
      schedules: "medicine_schedules",
      intakes: "intake_records",
      audit: "audit_log",
      settings: "application_settings",
    };
    const rowsFor = (store: string | null): FakeRow[] => tables[TABLE_KEY[store ?? ""] ?? ""] ?? [];

    if (url === "/api/session") {
      return json({ authenticated: false });
    }

    if (url === "/api/data" && init?.method === "POST") {
      console.log("FAKE POST:", init.body?.slice(0, 100));
      const body = JSON.parse(init.body ?? "{}") as {
        store?: string;
        op?: string;
        row?: Record<string, unknown>;
        rows?: Array<Record<string, unknown>>;
        id?: string;
        medicineId?: string;
        key?: string;
        value?: string;
      };
      const rows = rowsFor(body.store ?? "");

      if (body.op === "put" || body.op === "append") {
        const row = body.row;
        if (!row || typeof row.id !== "string") throw new Error("bad row");
        const wrapped: FakeRow = { id: row.id, data: row };
        const idx = rows.findIndex((r) => r.id === row.id);
        if (idx >= 0) rows[idx] = wrapped;
        else rows.push(wrapped);
        return json({ ok: true });
      }
      if (body.op === "putMany") {
        for (const row of body.rows ?? []) {
          if (typeof row.id !== "string") throw new Error("bad row");
          const wrapped: FakeRow = {
            id: row.id,
            medicine_id: String(row.medicineId ?? ""),
            data: row,
          };
          const idx = rows.findIndex((r) => r.id === row.id);
          if (idx >= 0) rows[idx] = wrapped;
          else rows.push(wrapped);
        }
        return json({ ok: true });
      }
      if (body.op === "delete") {
        const idx = rows.findIndex((r) =>
          body.store === "settings" ? r.key === body.key : r.id === body.id,
        );
        if (idx >= 0) rows.splice(idx, 1);
        return json({ ok: true });
      }
      if (body.op === "deleteByMedicine") {
        for (let i = rows.length - 1; i >= 0; i -= 1) {
          if ((rows[i].data as Record<string, unknown>).medicineId === body.medicineId) {
            rows.splice(i, 1);
          }
        }
        return json({ ok: true });
      }
      if (body.op === "clear") {
        rows.length = 0;
        return json({ ok: true });
      }
      if (body.op === "set") {
        const idx = rows.findIndex((r) => r.key === body.key);
        const row: FakeRow = {
          id: body.key ?? "",
          key: body.key ?? "",
          value: body.value ?? "",
          data: {},
        };
        if (idx >= 0) rows[idx] = row;
        else rows.push(row);
        return json({ ok: true });
      }
      return json({ error: `unsupported POST ${body.store}:${body.op}` });
    }

    if (url.startsWith("/api/data?")) {
      const params = new URLSearchParams(url.split("?")[1]);
      const store = params.get("store") ?? "";
      const action = params.get("action") ?? "";
      const rows = rowsFor(params.get("store"));

      if (store === "medicines" && action === "all") {
        return json({ rows: rows.map((r) => r.data) });
      }
      if (store === "medicines" && action === "count") {
        return json({ count: rows.length });
      }
      if (store === "medicines" && action === "get") {
        return json({ row: rows.find((r) => r.id === params.get("id"))?.data ?? null });
      }
      if (store === "schedules" && action === "all") {
        return json({ rows: rows.map((r) => r.data) });
      }
      if (store === "schedules" && action === "byMedicine") {
        return json({
          rows: rows
            .filter((r) => r.medicine_id === params.get("medicineId"))
            .map((r) => r.data),
        });
      }
      if (store === "intakes" && action === "byRange") {
        const from = params.get("from") ?? "";
        const to = params.get("to") ?? "9999";
        return json({
          rows: rows
            .filter((r) => {
              const date = String((r.data as Record<string, unknown>).scheduledDate);
              return date >= from && date <= to;
            })
            .map((r) => r.data),
        });
      }
      if (store === "intakes" && action === "getByOccurrence") {
        return json({
          row:
            rows.find(
              (r) => (r.data as Record<string, unknown>).occurrenceId === params.get("occurrenceId"),
            )?.data ?? null,
        });
      }
      if (store === "intakes" && action === "byMedicine") {
        return json({
          rows: rows
            .filter((r) => (r.data as Record<string, unknown>).medicineId === params.get("medicineId"))
            .map((r) => r.data),
        });
      }
      if (store === "audit" && action === "byRecord") {
        return json({
          rows: rows
            .filter((r) => (r.data as Record<string, unknown>).recordId === params.get("recordId"))
            .map((r) => r.data),
        });
      }
      if (store === "settings" && action === "all") {
        return json({ values: Object.fromEntries(rows.map((r) => [r.key, r.value])) });
      }
      if (store === "settings" && action === "get") {
        const row = rows.find((r) => r.key === params.get("key"));
        return json({ value: row ? row.value : null });
      }
      return json({ error: `unsupported GET ${store}:${action}` });
    }

    return { ok: false, status: 404, json: async () => ({ error: "not found" }) };
  };
}


describe("Cloud repositories (Vercel serverless API over mt_* tables)", () => {
  afterEach(() => {
    const original = globalThis.fetch;
    globalThis.fetch = original;
  });

  it("roundtrips medicines through the JSONB data payload", async () => {
    const tables = emptyTables();
    globalThis.fetch = makeFakeApi(tables) as unknown as typeof fetch;
    const repos = createCloudRepositories();
    const medicine = makeMedicine({ strength: "160 mg" });
    await repos.medicines.put(medicine);

    const all = await repos.medicines.getAll();
    expect(all).toHaveLength(1);
    expect(all[0]).toEqual(medicine);
    expect(await repos.medicines.count()).toBe(1);
    expect(tables.medicines[0].data).toEqual(medicine);
  });

  it("queries schedules by medicine", async () => {
    const tables = emptyTables();
    globalThis.fetch = makeFakeApi(tables) as unknown as typeof fetch;
    const repos = createCloudRepositories();
    await repos.schedules.putMany([
      makeSchedule("med-1", "08:00"),
      makeSchedule("med-1", "21:30"),
      makeSchedule("med-2", "13:00"),
    ]);
    expect((await repos.schedules.getByMedicine("med-1")).map((s) => s.time)).toEqual([
      "08:00",
      "21:30",
    ]);
    expect(await repos.schedules.getAll()).toHaveLength(3);
  });

  it("stores settings as key/value rows", async () => {
    const tables = emptyTables();
    globalThis.fetch = makeFakeApi(tables) as unknown as typeof fetch;
    const repos = createCloudRepositories();
    await repos.settings.set("app_settings", JSON.stringify({ patientName: "Ammi Jee" }));
    expect(await repos.settings.get("app_settings")).toContain("Ammi Jee");
    const all = await repos.settings.getAll();
    expect(all.app_settings).toBeTruthy();
    await repos.settings.delete("app_settings");
    expect(await repos.settings.get("app_settings")).toBeUndefined();
  });

  it("deletes intake records by medicine and queries ranges", async () => {
    const tables = emptyTables();
    globalThis.fetch = makeFakeApi(tables) as unknown as typeof fetch;
    const repos = createCloudRepositories();
    const medicine = makeMedicine();
    const schedule = makeSchedule(medicine.id, "08:00");
    const dose = getDosesForDate({
      medicines: [medicine],
      schedules: [schedule],
      records: [],
      date: TEST_DATE,
    })[0];
    await recordTaken(repos, dose);
    expect(await repos.intakes.getByRange(TEST_DATE, TEST_DATE)).toHaveLength(1);
    await repos.intakes.deleteByMedicine(medicine.id);
    expect(await repos.intakes.getByMedicine(medicine.id)).toHaveLength(0);
  });
});
