import { expect, test } from "@playwright/test";

/**
 * End-to-end flows (Phase 5 / §16 functional testing).
 *
 * Each test gets a fresh browser context. The init script clears the seeded
 * database exactly once per context (guarded by a localStorage flag so the
 * in-test reload does not wipe the test's own data).
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("__e2e_db_cleared")) {
      localStorage.setItem("__e2e_db_cleared", "1");
      indexedDB.deleteDatabase("medicine-tracker");
    }
    sessionStorage.clear();
  });
});

test("seeds the prescription with auto-assigned times (§9 + family request)", async ({
  page,
}) => {
  await page.goto("/#/medicines");
  await expect(page.getByRole("heading", { name: "Medicines" })).toBeVisible();
  await expect(page.getByText("NT-TOX")).toBeVisible();
  await expect(page.getByText("Valtec").first()).toBeVisible();
  // Medicines are active immediately with auto-assigned times (SOS gets its
  // three soft slots too)...
  await expect(page.getByText("Draft - confirm details")).toHaveCount(0);
  await expect(page.getByText("No times set")).toHaveCount(0);
  // ...but stay marked unverified until details are confirmed.
  await expect(page.getByText("Unverified").first()).toBeVisible();
  await expect(page.getByText("08:00 AM").first()).toBeVisible();
});

test("activate a medicine, record the dose, dashboard updates and persists (§7.2)", async ({
  page,
}) => {
  // Edit Valtec
  await page.goto("/#/medicines");
  await page.getByText("Valtec").first().waitFor();
  const valtecCard = page.locator("div.rounded-lg", { hasText: "Valtec" }).first();
  await valtecCard.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByRole("heading", { name: "Edit medicine" })).toBeVisible();

  // Start date + activate (time defaults to 08:00 for once daily)
  await page.locator("#start").fill("2026-12-31");
  await page.locator("input[type=checkbox]").check();
  await page.getByRole("button", { name: "Save medicine" }).click();
  await expect(page.getByRole("heading", { name: "Valtec" })).toBeVisible();

  // Dashboard shows the dose cards; times are past the grace window in the
  // evening, so the button reads "Taken (late)" - never auto-missed (§7.3).
  await page.goto("/#/");
  await page.getByText("MORNING").waitFor();
  // The end-of-day review prompt (§7.3) covers the dashboard at night -
  // dismiss it like a family member would, then record the dose.
  const leaveBtn = page.getByRole("button", { name: "Leave unrecorded" });
  if (await leaveBtn.isVisible().catch(() => false)) {
    await leaveBtn.click();
  }
  await expect(page.getByText("Valtec").first()).toBeVisible();
  await page
    .getByRole("button", { name: /Taken on time|Taken late|Mark as Taken/ })
    .first()
    .click();
  await expect(page.getByText(/Taken (on time|late) at/).first()).toBeVisible();
  // Many medicines are seeded active - one taken dose updates the overall
  // percentage without reaching 100%.
  await expect(page.getByText(/\d+% completed/)).toBeVisible();
});

test("history shows today's consumption record (§10)", async ({ page }) => {
  await page.goto("/#/history");
  await expect(page.getByText("Days with schedule")).toBeVisible();
  await expect(page.getByText("Average completion")).toBeVisible();
  // Fresh seed: today is the only scheduled day and its record is shown
  // with the auto-assigned medicines.
  await expect(page.getByText(/31 December 2026/).first()).toBeVisible();
  await expect(page.getByText("Valtec").first()).toBeVisible();
  await expect(page.getByText("Thyroxine").first()).toBeVisible();
});

test("PIN lock protects the app until unlocked (§12)", async ({ page }) => {
  await page.goto("/#/settings");
  await page.getByRole("heading", { name: /Security/ }).waitFor();
  await page.locator("#newPin").fill("12345");
  await page.locator("#confirmPin").fill("12345");
  await page.getByRole("button", { name: "Set PIN lock" }).click();
  await expect(page.getByText("PIN lock enabled")).toBeVisible();

  // New app session: reload re-locks (init script clears sessionStorage).
  await page.reload();
  await expect(page.getByText("Medicine Tracker is locked")).toBeVisible();

  await page.locator("#pin").fill("99999");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByText("Incorrect PIN")).toBeVisible();

  await page.locator("#pin").fill("12345");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
});
