import { describe, expect, it } from "vitest";
import { medicineFormSchema } from "@/services/medication.service";

const validBase = {
  name: "Valtec",
  form: "tablet" as const,
  frequency: "once_daily" as const,
  times: ["08:00"],
  status: "draft" as const,
  verified: false,
};

describe("medicineFormSchema", () => {
  it("accepts a valid draft medicine", () => {
    const result = medicineFormSchema.safeParse(validBase);
    expect(result.success).toBe(true);
  });

  it("requires a name", () => {
    const result = medicineFormSchema.safeParse({ ...validBase, name: "  " });
    expect(result.success).toBe(false);
  });

  it("requires exactly the expected number of times per frequency (§5.2)", () => {
    const tooFew = medicineFormSchema.safeParse({
      ...validBase,
      frequency: "twice_daily",
      times: ["08:00"],
    });
    expect(tooFew.success).toBe(false);

    const ok = medicineFormSchema.safeParse({
      ...validBase,
      frequency: "twice_daily",
      times: ["08:00", "20:00"],
    });
    expect(ok.success).toBe(true);
  });

  it("rejects invalid time formats", () => {
    const result = medicineFormSchema.safeParse({
      ...validBase,
      times: ["8am"],
    });
    expect(result.success).toBe(false);
  });

  it("requires a start date to activate (§15 rule 1)", () => {
    const result = medicineFormSchema.safeParse({
      ...validBase,
      status: "active",
      startDate: "",
    });
    expect(result.success).toBe(false);
  });

  it("requires at least one time to activate non-SOS medicines", () => {
    const result = medicineFormSchema.safeParse({
      ...validBase,
      status: "active",
      startDate: "2026-12-31",
      times: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an end date before the start date", () => {
    const result = medicineFormSchema.safeParse({
      ...validBase,
      startDate: "2027-01-10",
      endDate: "2027-01-01",
    });
    expect(result.success).toBe(false);
  });
});
