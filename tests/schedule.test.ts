import { describe, expect, it } from "vitest";
import {
  bucketForTime,
  getDosesForDate,
  getDisplayStatus,
  getSosMedicines,
} from "@/services/schedule.service";
import {
  TEST_DATE,
  makeMedicine,
  makeRecord,
  makeSchedule,
} from "./helpers";

function at(dateKey: string, hour: number, minute: number): Date {
  return new Date(
    Number(dateKey.slice(0, 4)),
    Number(dateKey.slice(5, 7)) - 1,
    Number(dateKey.slice(8, 10)),
    hour,
    minute,
  );
}

describe("getDosesForDate", () => {
  it("returns occurrences for active medicines inside their date range", () => {
    const medicine = makeMedicine();
    const schedule = makeSchedule(medicine.id, "08:00");
    const doses = getDosesForDate({
      medicines: [medicine],
      schedules: [schedule],
      records: [],
      date: TEST_DATE,
    });
    expect(doses).toHaveLength(1);
    expect(doses[0].time).toBe("08:00");
    expect(doses[0].medicine.name).toBe("Valtec");
  });

  it("excludes medicines that have not started yet", () => {
    const medicine = makeMedicine({ startDate: "2027-01-05" });
    const schedule = makeSchedule(medicine.id, "08:00");
    expect(
      getDosesForDate({ medicines: [medicine], schedules: [schedule], records: [], date: TEST_DATE }),
    ).toHaveLength(0);
  });

  it("keeps showing medicines beyond their written end date", () => {
    // Doctors frequently continue prescriptions beyond the original course:
    // an active medicine keeps appearing until paused/discontinued/deleted.
    const medicine = makeMedicine({ endDate: "2026-12-30" });
    const schedule = makeSchedule(medicine.id, "08:00");
    const doses = getDosesForDate({
      medicines: [medicine],
      schedules: [schedule],
      records: [],
      date: TEST_DATE,
    });
    expect(doses).toHaveLength(1);
  });

  it("excludes draft, paused and discontinued medicines", () => {
    const schedule = makeSchedule("med-1", "08:00");
    for (const status of ["draft", "paused", "discontinued"] as const) {
      const doses = getDosesForDate({
        medicines: [makeMedicine({ status })],
        schedules: [schedule],
        records: [],
        date: TEST_DATE,
      });
      expect(doses).toHaveLength(0);
    }
  });

  it("excludes disabled schedules but includes SOS slots (family request)", () => {
    const sos = makeMedicine({ id: "sos-1", frequency: "sos" });
    const regular = makeMedicine({ id: "med-2" });
    const doses = getDosesForDate({
      medicines: [sos, regular],
      schedules: [
        makeSchedule("sos-1", "08:00"),
        makeSchedule("med-2", "09:00", { enabled: false }),
        makeSchedule("med-2", "21:00"),
      ],
      records: [],
      date: TEST_DATE,
    });
    // SOS slots are visible (morning / mid day / afternoon) but generate
    // no automatic reminders (§5.2). Disabled schedules are excluded.
    expect(doses.map((d) => `${d.medicineId} ${d.time}`)).toEqual([
      "sos-1 08:00",
      "med-2 21:00",
    ]);
  });

  it("sorts doses by time and attaches matching records", () => {
    const medicine = makeMedicine();
    const morning = makeSchedule(medicine.id, "08:00");
    const evening = makeSchedule(medicine.id, "20:00");
    const record = makeRecord({
      occurrenceId: `${medicine.id}|${evening.id}|${TEST_DATE}|20:00`,
      status: "taken",
    });
    const doses = getDosesForDate({
      medicines: [medicine],
      schedules: [evening, morning],
      records: [record],
      date: TEST_DATE,
    });
    expect(doses.map((d) => d.time)).toEqual(["08:00", "20:00"]);
    expect(doses[1].record?.status).toBe("taken");
  });
});

describe("getSosMedicines", () => {
  it("returns only active SOS medicines", () => {
    const sos = makeMedicine({ id: "sos-1", frequency: "sos" });
    const regular = makeMedicine({ id: "med-2", frequency: "once_daily" });
    const result = getSosMedicines([sos, regular], TEST_DATE);
    expect(result.map((m) => m.id)).toEqual(["sos-1"]);
  });
});

describe("getDisplayStatus", () => {
  const medicine = makeMedicine();
  const schedule = makeSchedule(medicine.id, "08:00");
  const doses = getDosesForDate({
    medicines: [medicine],
    schedules: [schedule],
    records: [],
    date: TEST_DATE,
  });
  const dose = doses[0];

  it("is pending before the scheduled time", () => {
    expect(
      getDisplayStatus({ dose, now: at(TEST_DATE, 7, 0), graceMinutes: 120 }),
    ).toBe("pending");
  });

  it("is due within the grace window", () => {
    expect(
      getDisplayStatus({ dose, now: at(TEST_DATE, 8, 30), graceMinutes: 120 }),
    ).toBe("due");
  });

  it("is unconfirmed after the grace window - never auto-missed (§7.3)", () => {
    expect(
      getDisplayStatus({ dose, now: at(TEST_DATE, 10, 1), graceMinutes: 120 }),
    ).toBe("unconfirmed");
  });

  it("reflects the stored record status when present", () => {
    const withRecord = getDosesForDate({
      medicines: [medicine],
      schedules: [schedule],
      records: [makeRecord({ status: "missed" })],
      date: TEST_DATE,
    })[0];
    expect(getDisplayStatus({ dose: withRecord, now: at(TEST_DATE, 7, 0), graceMinutes: 120 })).toBe(
      "missed",
    );
  });

  it("treats unrecorded doses on past days as unconfirmed", () => {
    const pastDose = getDosesForDate({
      medicines: [medicine],
      schedules: [schedule],
      records: [],
      date: "2026-12-30",
    })[0];
    expect(
      getDisplayStatus({ dose: pastDose, now: at(TEST_DATE, 7, 0), graceMinutes: 120 }),
    ).toBe("unconfirmed");
  });
});

describe("bucketForTime", () => {
  it("groups times into day parts", () => {
    expect(bucketForTime("08:00").id).toBe("morning");
    expect(bucketForTime("13:30").id).toBe("noon");
    expect(bucketForTime("20:00").id).toBe("evening");
    expect(bucketForTime("22:00").id).toBe("night");
    expect(bucketForTime("02:00").id).toBe("night");
    expect(bucketForTime("12:00").id).toBe("noon");
    expect(bucketForTime("16:00").id).toBe("evening");
    expect(bucketForTime("21:00").id).toBe("night");
  });
});
