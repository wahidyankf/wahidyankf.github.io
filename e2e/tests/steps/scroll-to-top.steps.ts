import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";

const { When, Then } = createBdd();

// The distance one wheel gesture scrolls, and the offset a visitor has scrolled past before the button shows.
const WHEEL_DISTANCE = 1000;
const SCROLLED_PAST = 300;

When("a visitor opens a page", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("load");
});

Then("no scroll-to-top button is shown", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Scroll to top" })).toHaveCount(0);
});

When("the visitor scrolls down the page", async ({ page }) => {
  await page.mouse.wheel(0, WHEEL_DISTANCE);
  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(SCROLLED_PAST);
});

Then("a scroll-to-top button is shown", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Scroll to top" })).toBeVisible();
});

When("the visitor clicks the scroll-to-top button", async ({ page }) => {
  await page.getByRole("button", { name: "Scroll to top" }).click();
});

// @scenario specs/behaviours/scroll-to-top.feature: The scroll-to-top button appears after scrolling down and returns the visitor to the top
Then("the page scrolls back to the top", async ({ page }) => {
  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBe(0);
});
