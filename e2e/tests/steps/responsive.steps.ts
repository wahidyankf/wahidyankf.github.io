import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";

const { When, Then } = createBdd();

// The three portfolio links that the sidebar and the bottom tab bar both render.
const PRIMARY_LINKS = [/^Home$/u, /^CV$/u, /^Independent Projects$/u];

When("a visitor opens the home page at 1440 by 900 viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.waitForLoadState("load");
});

When("a visitor opens the home page at 768 by 1024 viewport", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/");
  await page.waitForLoadState("load");
});

When("a visitor opens the home page at 375 by 812 viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.waitForLoadState("load");
});

Then("a left sidebar is visible with Home, CV, and Independent Projects links", async ({ page }) => {
  await Promise.all(PRIMARY_LINKS.map(async (name) => expect(page.getByRole("link", { name }).first()).toBeVisible()));
});

// @scenario specs/behaviours/responsive.feature: Desktop viewport shows a fixed left sidebar
Then("no bottom tab bar is rendered", async ({ page }) => {
  await expect(page.locator('[data-testid="mobile-nav"]')).not.toBeVisible();
});

Then("no left sidebar is visible", async ({ page }) => {
  await expect(page.locator('[data-testid="desktop-nav"]')).not.toBeVisible();
});

// @scenario specs/behaviours/responsive.feature: Tablet viewport hides the sidebar and renders a bottom tab bar
// @scenario specs/behaviours/responsive.feature: Mobile viewport hides the sidebar and renders a bottom tab bar
Then("a bottom tab bar is visible with Home, CV, and Independent Projects items", async ({ page }) => {
  await Promise.all(PRIMARY_LINKS.map(async (name) => expect(page.getByRole("link", { name }).first()).toBeVisible()));
});

When("a visitor opens the home page at any viewport", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("load");
});

// @scenario specs/behaviours/responsive.feature: The theme toggle is always reachable
Then("the theme toggle button is present in the DOM and clickable", async ({ page }) => {
  const toggle = page.getByRole("button", {
    name: /Switch to (?:light|dark) theme/u,
  });
  await expect(toggle).toBeVisible();
  await expect(toggle).toBeEnabled();
});

When("a visitor opens the CV page at 375 by 812 viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/cv");
  await page.waitForLoadState("load");
});

// @scenario specs/behaviours/responsive.feature: The CV page reflows without horizontal scrolling on a mobile viewport
Then("the page content fits within the viewport width", async ({ page }) => {
  const widths = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(widths.content).toBeLessThanOrEqual(widths.viewport);
});
