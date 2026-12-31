import { describe, expect, it } from "vitest";
import {
  buildRangeSummaries,
  summarizeDisplay,
} from "@/services/schedule.service";
import { TEST_DATE, makeMedicine, makeRecord, makeSchedule } from "./helpers";
import type { DoseDisplayStatus } from "@/types";

describe("summarizeDisplay", () => {
  it("computes counters and completion percentage", () => {
    const doses = [
      { displayStatus: "taken" as DoseDisplayStatus },
      { displayStatus: "taken" as DoseDisplayStatus },
      { displayStatus: "due" as DoseDisplayStatus },
      { displayStatus: "unconfirmed" as DoseDisplayStatus },
    ];
    const summary = summarizeDisplay(doses as never, 0);
    expect(summary.scheduled).toBe(4);
    expect(summary.taken).toBe(2);
    expect(summary.due).toBe(1);
    expect(summary.unconfirmed).toBe(1);
    expect(summary.percent).toBe(50);
  });

  it("returns null percent when nothing is scheduled (§15 rule 12)", () => {
    const summary = summarizeDisplay([], 0);
    expect(summary.scheduled).toBe(0);
    expect(summary.percent).toBeNull();
  });

  it("counts recorded SOS doses separately", () => {
    const summary = summarizeDisplay([], 2);
    expect(summary.sosTaken).toBe(2);
  });
});

describe("buildRangeSummaries", () => {
  it("uses the schedule applicable on each date (§15 rule 11)", () => {
    const medicine = makeMedicine({ startDate: "2026-12-30" });
    const schedule = makeSchedule(medicine.id, "08:00");
    const takenRecord = makeRecord({
      medicineId: medicine.id,
      scheduledDate: TEST_DATE,
      scheduledTime: "08:00",
      status: "taken",
    });

    const days = buildRangeSummaries({
      startDate: "2026-12-29",
      days: 3,
      medicines: [medicine],
      schedules: [schedule],
      records: [takenRecord],
    });

    expect(days).toHaveLength(3);
    // 29 Dec: treatment had not started - no schedule, no percent.
    expect(days[0].hasSchedule).toBe(false);
    expect(days[0].summary.percent).toBeNull();
    // 30 Dec: scheduled but unrecorded -> 0% taken, unconfirmed count 1.
    expect(days[1].hasSchedule).toBe(true);
    expect(days[1].summary.taken).toBe(0);
    expect(days[1].summary.unconfirmed).toBe(1);
    // 31 Dec: taken.
    expect(days[2].summary.taken).toBe(1);
    expect(days[2].summary.percent).toBe(100);
  });
});
