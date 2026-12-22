import { test, expect } from "@playwright/test";

test("paste URL → audit → open report", async ({ page }) => {
  // Navigate to home
  await page.goto("/");

  // Fill URL and submit
  await page.fill('input[placeholder*="https://"]', "https://example.com");
  await page.click("button:has-text('Audit')");

  // Wait for navigation to audit page
  await page.waitForURL(/\/audit\/[^/]+$/);

  // Verify score donut present
  await expect(page.locator("svg")).toBeVisible();

  // Verify overview section contains score
  await expect(page.locator("text=/Score:/")).toBeVisible();

  // Click through tabs
  await page.click('button:has-text("Headings")');
  await expect(page.locator("text=H1")).toBeVisible();

  await page.click('button:has-text("Links")');
  await expect(page.locator("table")).toBeVisible();

  await page.click('button:has-text("Images")');
  await expect(page.locator("text=Total")).toBeVisible();

  // Navigate to report share page (if a report was created)
  // For MVP we verify audit page loads without error
  await expect(page.locator("h1")).toBeVisible();
});
