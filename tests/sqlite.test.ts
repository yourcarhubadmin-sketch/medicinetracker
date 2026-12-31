import { describe, expect, it } from "vitest";
import { openSqliteDatabase } from "@/database/sqlite/repositories";
import { MemoryFileStore } from "@/database/file-store";
import { recordTaken } from "@/services/intake.service";
import { getDosesForDate } from "@/services/schedule.service";
import { seedIfEmpty } from "@/database/seed/seed";
import { todayKey } from "@/utils/dates";
import {
  TEST_DATE,
  makeMedicine,
  makeSchedule,
} from "./helpers";

describe("SQLite repositories (desktop storage, §8)", () => {
  it("roundtrips medicines, schedules, records and settings", async () => {
    const store = new MemoryFileStore();
    const handle = await openSqliteDatabase(store);
    const repos = handle.repos;

    const medicine = makeMedicine({ strength: "160 mg", genericName: "Valsartan" });
    const schedule = makeSchedule(medicine.id, "08:00");
    await repos.medicines.put(medicine);
    await repos.schedules.putMany([schedule]);
    const dose = getDosesForDate({
      medicines: [medicine],
      schedules: [schedule],
      records: [],
      date: TEST_DATE,
    })[0];
    await recordTaken(repos, dose);
    await repos.settings.set("app_settings", JSON.stringify({ patientName: "Ammi Jee" }));
    await handle.flush();

    // Reload from the persisted bytes - a fresh process simulation.
    const reopened = await openSqliteDatabase(store);
    const [medicines, schedules, records] = await Promise.all([
      reopened.repos.medicines.getAll(),
      reopened.repos.schedules.getAll(),
      reopened.repos.intakes.getByRange("0000-01-01", "9999-12-31"),
    ]);
    expect(medicines).toHaveLength(1);
    expect(medicines[0].strength).toBe("160 mg");
    expect(medicines[0].genericName).toBe("Valsartan");
    expect(medicines[0].startDate).toBe(medicine.startDate);
    expect(schedules).toHaveLength(1);
    expect(schedules[0].time).toBe("08:00");
    expect(records).toHaveLength(1);
    expect(records[0].occurrenceId).toBe(dose.occurrenceId);
    expect(await reopened.repos.settings.get("app_settings")).toContain("Ammi Jee");
  });

  it("enforces the unique occurrence constraint across ids (§8.6)", async () => {
    const { repos } = await openSqliteDatabase(new MemoryFileStore());
    const medicine = makeMedicine();
    const schedule = makeSchedule(medicine.id, "08:00");
    const dose = getDosesForDate({
      medicines: [medicine],
      schedules: [schedule],
      records: [],
      date: TEST_DATE,
    })[0];
    await recordTaken(repos, dose);
    const stored = await repos.intakes.getByOccurrence(dose.occurrenceId!);
    // A different record id claiming the same occurrence must be rejected.
    await expect(
      repos.intakes.put({ ...stored!, id: "other-id" }),
    ).rejects.toThrow(/duplicate/i);
    // Updating the same record (same id, same occurrence) must work.
    await expect(
      repos.intakes.put({ ...stored!, notes: "late" }),
    ).resolves.toBeUndefined();
  });

  it("seeds the prescription with auto-assigned times (§9, family request)", async () => {
    const { repos } = await openSqliteDatabase(new MemoryFileStore());
    await seedIfEmpty(repos);
    const medicines = await repos.medicines.getAll();
    expect(medicines).toHaveLength(11);
    // Every medicine is active from today with a start date, even though
    // details are still unverified (badges remain as a safety hint).
    expect(medicines.every((m) => m.status === "active")).toBe(true);
    expect(medicines.every((m) => m.startDate === todayKey())).toBe(true);

    const schedules = await repos.schedules.getAll();
    // 4x "1+1" (2) + 5x once daily (1) + 1x TDS (3) + 1x SOS slots (3) = 19.
    expect(schedules).toHaveLength(19);
    const valtec = medicines.find((m) => m.name === "Valtec")!;
    const valtecTimes = schedules
      .filter((s) => s.medicineId === valtec.id)
      .map((s) => s.time);
    expect(valtecTimes).toEqual(["08:00"]);
    const imodium = medicines.find((m) => m.name === "Imodium")!;
    const imodiumTimes = schedules
      .filter((s) => s.medicineId === imodium.id)
      .map((s) => s.time);
    expect(imodiumTimes).toEqual(["08:00", "13:00", "16:30"]);
    const entamizole = medicines.find((m) => m.name === "Entamizole DS")!;
    const entTimes = schedules
      .filter((s) => s.medicineId === entamizole.id)
      .map((s) => s.time);
    expect(entTimes).toEqual(["08:00", "21:30"]); // 1+1 = morning + bedtime

    // Re-seeding must be a no-op.
    await seedIfEmpty(repos);
    expect(await repos.medicines.count()).toBe(11);
  });

  it("upgrades untouched old drafts in place (seed v2)", async () => {
    const { repos } = await openSqliteDatabase(new MemoryFileStore());
    // Simulate an old v1 database: medicines exist as drafts without times.
    await repos.medicines.put(
      makeMedicine({ id: "old-1", name: "Valtec", status: "draft" }),
    );
    await repos.medicines.put(
      makeMedicine({ id: "old-2", name: "Risek", status: "draft" }),
    );
    // The user already set up one medicine - it must not be touched.
    await repos.medicines.put(
      makeMedicine({ id: "old-3", name: "Cosome-E", status: "active" }),
    );
    await repos.schedules.putMany([
      { id: "existing", medicineId: "old-3", time: "07:00", enabled: true },
    ]);

    await seedIfEmpty(repos);

    const valtec = await repos.medicines.get("old-1");
    expect(valtec?.status).toBe("active");
    const valtecTimes = await repos.schedules.getByMedicine("old-1");
    expect(valtecTimes.map((s) => s.time)).toEqual(["08:00"]);

    const risek = await repos.medicines.get("old-2");
    expect(risek?.status).toBe("active");

    const cosomeTimes = await repos.schedules.getByMedicine("old-3");
    expect(cosomeTimes).toHaveLength(1);
    expect(cosomeTimes[0].id).toBe("existing");
  });

  it("persists debounced writes through the FileStore", async () => {
    const store = new MemoryFileStore();
    const { repos } = await openSqliteDatabase(store);
    await repos.medicines.put(makeMedicine());
    // Wait past the 400ms persist debounce.
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(store.writeCount).toBeGreaterThanOrEqual(1);
  });
});
