import { describe, expect, it } from "vitest";
import {
  DomainError,
  clearRecord,
  confirmMissed,
  recordSosDose,
  recordSkipped,
  recordTaken,
  updateRecordStatus,
} from "@/services/intake.service";
import { getDosesForDate } from "@/services/schedule.service";
import {
  TEST_DATE,
  createInMemoryRepos,
  makeMedicine,
  makeSchedule,
} from "./helpers";

function doseFor() {
  const medicine = makeMedicine();
  const schedule = makeSchedule(medicine.id, "08:00");
  const doses = getDosesForDate({
    medicines: [medicine],
    schedules: [schedule],
    records: [],
    date: TEST_DATE,
  });
  return doses[0];
}

describe("recordTaken", () => {
  it("creates an intake record and an audit entry", async () => {
    const repos = createInMemoryRepos();
    const dose = doseFor();
    const record = await recordTaken(repos, dose, new Date(2026, 11, 31, 8, 5));
    expect(record.status).toBe("taken");
    expect(record.occurrenceId).toBe(dose.occurrenceId);
    expect(record.actualDatetime).toBeTruthy();
    const audit = await repos.audit.getByRecord(record.id);
    expect(audit).toHaveLength(1);
    expect(audit[0].previousStatus).toBe("none");
    expect(audit[0].newStatus).toBe("taken");
  });

  it("records the scheduled time for 'on time' and the actual time for 'late'", async () => {
    const onTimeRepos = createInMemoryRepos();
    const onTimeDose = doseFor();
    const onTime = await recordTaken(onTimeRepos, onTimeDose, new Date(2026, 11, 31, 19, 0), {
      onTime: true,
    });
    const scheduledIso = new Date(2026, 11, 31, 8, 0).toISOString();
    expect(onTime.actualDatetime).toBe(scheduledIso);

    const lateRepos = createInMemoryRepos();
    const lateDose = doseFor();
    const late = await recordTaken(lateRepos, lateDose, new Date(2026, 11, 31, 19, 45));
    expect(late.actualDatetime).toBe(new Date(2026, 11, 31, 19, 45).toISOString());
  });

  it("rejects duplicate intake for the same occurrence (§15 rule 6)", async () => {
    const repos = createInMemoryRepos();
    const dose = doseFor();
    await recordTaken(repos, dose);
    await expect(recordTaken(repos, dose)).rejects.toBeInstanceOf(DomainError);
  });

  it("allows correcting a skipped dose to taken", async () => {
    const repos = createInMemoryRepos();
    const dose = doseFor();
    const skipped = await recordSkipped(repos, dose);
    const taken = await recordTaken(repos, dose);
    expect(taken.id).toBe(skipped.id);
    expect(taken.status).toBe("taken");
    const audit = await repos.audit.getByRecord(taken.id);
    expect(audit.map((a) => [a.previousStatus, a.newStatus])).toContainEqual([
      "skipped",
      "taken",
    ]);
  });
});

describe("confirmMissed", () => {
  it("stores an explicit missed status", async () => {
    const repos = createInMemoryRepos();
    const dose = doseFor();
    const record = await confirmMissed(repos, dose);
    expect(record.status).toBe("missed");
  });
});

describe("recordSosDose", () => {
  it("records as-required doses without occurrence ids, repeats allowed", async () => {
    const repos = createInMemoryRepos();
    const medicine = makeMedicine({ frequency: "sos" });
    const first = await recordSosDose(repos, medicine, new Date(2026, 11, 31, 9, 0));
    const second = await recordSosDose(repos, medicine, new Date(2026, 11, 31, 15, 0));
    expect(first.occurrenceId).toBeUndefined();
    expect(second.occurrenceId).toBeUndefined();
    expect(first.scheduledDate).toBe(TEST_DATE);
    expect(second.scheduledDate).toBe(TEST_DATE);
  });
});

describe("clearRecord", () => {
  it("deletes the record and logs the clear in the audit (§7.4)", async () => {
    const repos = createInMemoryRepos();
    const dose = doseFor();
    const taken = await recordTaken(repos, dose);
    await clearRecord(repos, taken);
    const restored = await repos.intakes.getByOccurrence(dose.occurrenceId!);
    expect(restored).toBeNull();
    const audit = await repos.audit.getByRecord(taken.id);
    expect(audit[audit.length - 1].newStatus).toBe("cleared");
    expect(audit[audit.length - 1].previousStatus).toBe("taken");
  });
});

describe("updateRecordStatus", () => {
  it("keeps an audit trail of the original status (§7.4)", async () => {
    const repos = createInMemoryRepos();
    const dose = doseFor();
    const taken = await recordTaken(repos, dose);
    const corrected = await updateRecordStatus(repos, taken, "skipped", new Date(), "Family correction");
    expect(corrected.status).toBe("skipped");
    const audit = await repos.audit.getByRecord(corrected.id);
    expect(audit).toHaveLength(2);
    expect(audit[1].previousStatus).toBe("taken");
    expect(audit[1].newStatus).toBe("skipped");
    expect(audit[1].note).toBe("Family correction");
  });
});
