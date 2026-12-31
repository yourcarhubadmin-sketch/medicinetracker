import { describe, expect, it } from "vitest";
import { correctDose } from "@/services/intake.service";
import { getDosesForDate } from "@/services/schedule.service";
import {
  TEST_DATE,
  createInMemoryRepos,
  makeMedicine,
  makeSchedule,
} from "./helpers";

function dosesWith(medicine = makeMedicine()) {
  const schedule = makeSchedule(medicine.id, "08:00");
  const doses = getDosesForDate({
    medicines: [medicine],
    schedules: [schedule],
    records: [],
    date: TEST_DATE,
  });
  return { doses, medicine, schedule };
}

describe("correctDose (§7.4, §10)", () => {
  it("creates a record when none exists", async () => {
    const repos = createInMemoryRepos();
    const dose = dosesWith().doses[0];
    const record = await correctDose(repos, dose, "missed");
    expect(record.status).toBe("missed");
    expect(record.occurrenceId).toBe(dose.occurrenceId);
  });

  it("updates an existing record and keeps the audit trail", async () => {
    const repos = createInMemoryRepos();
    const dose = dosesWith().doses[0];
    const taken = await correctDose(repos, dose, "taken");
    const corrected = await correctDose(repos, { ...dose, record: taken }, "skipped");
    expect(corrected.id).toBe(taken.id);
    expect(corrected.status).toBe("skipped");
    const audit = await repos.audit.getByRecord(corrected.id);
    expect(audit.map((a) => [a.previousStatus, a.newStatus])).toContainEqual([
      "taken",
      "skipped",
    ]);
  });
});
