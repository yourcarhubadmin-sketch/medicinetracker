import { describe, expect, it } from "vitest";
import {
  backupService,
  validateBackup,
  BACKUP_VERSION,
} from "@/services/backup.service";
import {
  TEST_DATE,
  createInMemoryRepos,
  makeMedicine,
  makeSchedule,
} from "./helpers";
import { recordTaken } from "@/services/intake.service";
import { getDosesForDate } from "@/services/schedule.service";

describe("validateBackup", () => {
  it("accepts a structurally valid backup", () => {
    const result = validateBackup({
      version: BACKUP_VERSION,
      exportedAt: "2026-12-31T10:00:00.000Z",
      medicines: [
        {
          id: "m1",
          name: "Valtec",
          form: "tablet",
          frequency: "once_daily",
          status: "active",
          verified: true,
          createdAt: "2026-12-31T00:00:00.000Z",
          updatedAt: "2026-12-31T00:00:00.000Z",
        },
      ],
      medicine_schedules: [{ id: "s1", medicineId: "m1", time: "08:00", enabled: true }],
      intake_records: [],
      audit_log: [],
      application_settings: { seed_version: "1" },
    });
    expect(result.ok).toBe(true);
  });

  it("rejects wrong backup versions (§11)", () => {
    const result = validateBackup({
      version: 99,
      exportedAt: "x",
      medicines: [],
      medicine_schedules: [],
      intake_records: [],
      audit_log: [],
      application_settings: {},
    });
    expect(result.ok).toBe(false);
  });

  it("rejects garbage input", () => {
    expect(validateBackup(null).ok).toBe(false);
    expect(validateBackup({ hello: "world" }).ok).toBe(false);
    expect(validateBackup("backup.json").ok).toBe(false);
  });
});

describe("backup roundtrip (export -> import)", () => {
  it("restores medicines, schedules, records, audit and settings", async () => {
    const source = createInMemoryRepos();
    const medicine = makeMedicine({ strength: "160 mg", genericName: "Valsartan" });
    const schedule = makeSchedule(medicine.id, "08:00");
    await source.medicines.put(medicine);
    await source.schedules.putMany([schedule]);
    const dose = getDosesForDate({
      medicines: [medicine],
      schedules: [schedule],
      records: [],
      date: TEST_DATE,
    })[0];
    await recordTaken(source, dose);
    await source.settings.set("app_settings", JSON.stringify({ patientName: "Ammi Jee" }));

    const backup = await backupService.exportJson(source);
    expect(backup.version).toBe(BACKUP_VERSION);
    expect(backup.medicines).toHaveLength(1);
    expect(backup.intake_records).toHaveLength(1);
    expect(backup.audit_log.length).toBeGreaterThanOrEqual(1);

    const target = createInMemoryRepos();
    // Give the target unrelated data to prove replace-mode import.
    await target.medicines.put(makeMedicine({ id: "other", name: "Other" }));
    await backupService.importJson(target, backup);

    const [medicines, schedules, records] = await Promise.all([
      target.medicines.getAll(),
      target.schedules.getAll(),
      target.intakes.getByRange("0000-01-01", "9999-12-31"),
    ]);
    expect(medicines.map((m) => m.id)).toEqual([medicine.id]);
    expect(schedules).toHaveLength(1);
    expect(records).toHaveLength(1);
    // Fields beyond the validation schema must survive the roundtrip
    // (zod parsing strips unknown keys, so import must use the raw data).
    expect(medicines[0].startDate).toBe(medicine.startDate);
    expect(medicines[0].strength).toBe(medicine.strength);
    expect(records[0].occurrenceId).toBe(dose.occurrenceId);
    expect((await target.settings.get("app_settings"))).toContain("Ammi Jee");

    const audit = await target.audit.getByRecord(records[0].id);
    expect(audit.length).toBeGreaterThanOrEqual(1);
  });

  it("rejects invalid backups on import", async () => {
    const repos = createInMemoryRepos();
    await expect(
      backupService.importJson(repos, { version: 123 } as never),
    ).rejects.toThrow(/not a valid/i);
  });
});

describe("exportCsv", () => {
  it("produces a BOM-prefixed CSV with header and record rows", async () => {
    const repos = createInMemoryRepos();
    const medicine = makeMedicine({ name: "Valtec", strength: "160 mg" });
    const schedule = makeSchedule(medicine.id, "08:00");
    await repos.medicines.put(medicine);
    const dose = getDosesForDate({
      medicines: [medicine],
      schedules: [schedule],
      records: [],
      date: TEST_DATE,
    })[0];
    await recordTaken(repos, dose);

    const csv = await backupService.exportCsv(repos);
    expect(csv.charCodeAt(0)).toBe(0xfeff); // BOM
    const lines = csv.replace(/^\ufeff/, "").trim().split("\r\n");
    expect(lines[0]).toContain('"Date"');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"Valtec"');
    expect(lines[1]).toContain('"taken"');
  });

  it("escapes embedded quotes", async () => {
    const repos = createInMemoryRepos();
    const medicine = makeMedicine({ instructions: undefined });
    await repos.medicines.put(medicine);
    const dose = getDosesForDate({
      medicines: [medicine],
      schedules: [makeSchedule(medicine.id, "09:00")],
      records: [],
      date: TEST_DATE,
    })[0];
    await recordTaken(repos, dose);
    const record = (await repos.intakes.getByRange("0000-01-01", "9999-12-31"))[0];
    record.notes = 'She said "after food"';
    await repos.intakes.put(record);

    const csv = await backupService.exportCsv(repos);
    expect(csv).toContain('""after food""');
  });
});
