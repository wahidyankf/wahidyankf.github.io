import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

const { When, Then } = createBdd();

const scrollToTopButton = (page: Page) => page.getByRole("button", { name: "Scroll to top" });

When("a visitor opens a page", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("load");
});

Then("no scroll-to-top button is shown", async ({ page }) => {
  await expect(scrollToTopButton(page)).toHaveCount(0);
});

When("the visitor scrolls down the page", async ({ page }) => {
  await page.mouse.wheel(0, 1000);
  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
});

Then("a scroll-to-top button is shown", async ({ page }) => {
  await expect(scrollToTopButton(page)).toBeVisible();
});

When("the visitor clicks the scroll-to-top button", async ({ page }) => {
  await scrollToTopButton(page).click();
});

// @scenario specs/behaviours/scroll-to-top.feature: The scroll-to-top button appears after scrolling down and returns the visitor to the top
Then("the page scrolls back to the top", async ({ page }) => {
  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBe(0);
});
