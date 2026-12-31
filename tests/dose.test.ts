import { describe, expect, it } from "vitest";
import { occurrenceIdFor } from "@/utils/dose";

describe("occurrenceIdFor", () => {
  it("is deterministic for the same dose", () => {
    const a = occurrenceIdFor("med-1", "sch-1", "2026-12-31", "08:00");
    const b = occurrenceIdFor("med-1", "sch-1", "2026-12-31", "08:00");
    expect(a).toBe(b);
  });

  it("differs by medicine, schedule, date and time", () => {
    const base = occurrenceIdFor("med-1", "sch-1", "2026-12-31", "08:00");
    expect(occurrenceIdFor("med-2", "sch-1", "2026-12-31", "08:00")).not.toBe(base);
    expect(occurrenceIdFor("med-1", "sch-2", "2026-12-31", "08:00")).not.toBe(base);
    expect(occurrenceIdFor("med-1", "sch-1", "2027-01-01", "08:00")).not.toBe(base);
    expect(occurrenceIdFor("med-1", "sch-1", "2026-12-31", "20:00")).not.toBe(base);
  });
});
