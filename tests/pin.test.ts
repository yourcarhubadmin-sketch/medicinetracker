import { describe, expect, it } from "vitest";
import { isValidPin, sha256Hex } from "@/utils/hash";

describe("PIN rules (web: exactly 5 digits, §12)", () => {
  it("accepts a 5-digit PIN", () => {
    expect(isValidPin("12345")).toBe(true);
    expect(isValidPin("00000")).toBe(true);
  });

  it("rejects wrong lengths and non-digits", () => {
    expect(isValidPin("1234")).toBe(false);
    expect(isValidPin("123456")).toBe(false);
    expect(isValidPin("12a45")).toBe(false);
    expect(isValidPin("")).toBe(false);
  });

  it("hashes deterministically and never returns the plain PIN", async () => {
    const hash = await sha256Hex("12345");
    expect(hash).toHaveLength(64);
    expect(hash).not.toContain("12345");
    expect(await sha256Hex("12345")).toBe(hash);
    expect(await sha256Hex("12346")).not.toBe(hash);
  });
});
