import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

const { When, Then } = createBdd();
const observedScrollTopUrls = new WeakMap<Page, string>();

When('the visitor types "TypeScript" in the search input', async ({ page }) => {
  const input = page.getByPlaceholder(/Search skills, languages, or frameworks/iu);
  await input.fill("TypeScript");
});

// @scenario specs/behaviours/search.feature: Typing a term updates the URL query string
Then(String.raw`the URL becomes \/?search=TypeScript`, async ({ page }) => {
  await expect(page).toHaveURL(/\?search=TypeScript$/u);
});

// @scenario specs/behaviours/search.feature: Clicking a skill pill navigates to the CV with scrollTop
Then(String.raw`the URL becomes \/cv?search=TypeScript&scrollTop=true`, async ({ page }) => {
  expect(observedScrollTopUrls.get(page)).toMatch(/\/cv\?search=TypeScript&scrollTop=true$/u);
});

When('a visitor opens the home page with search term "TypeScript"', async ({ page }) => {
  await page.goto("/?search=TypeScript");
  await page.waitForLoadState("load");
});

// @scenario specs/behaviours/search.feature: Matching content is highlighted with a yellow mark
Then('the matching pill wraps "TypeScript" in a mark element', async ({ page }) => {
  const mark = page
    .locator("mark")
    .filter({ hasText: /TypeScript/iu })
    .first();
  await expect(mark).toBeVisible();
});

When('a visitor opens the home page with search term "NoSuchTerm"', async ({ page }) => {
  await page.goto("/?search=NoSuchTerm");
  await page.waitForLoadState("load");
});

// @scenario specs/behaviours/search.feature: Non-matching About Me shows a placeholder
Then('the About Me card shows "No matching content in the About Me section."', async ({ page }) => {
  await expect(page.getByText(/No matching content in the About Me section\./iu)).toBeVisible();
});

When('the visitor clicks the "TypeScript" skill pill', async ({ page }) => {
  await page.goto("/?search=TypeScript");
  await page.waitForLoadState("load");
  const pill = page
    .getByRole("button")
    .filter({ hasText: /^TypeScript$/u })
    .first();
  // The CV page removes scrollTop from the URL as soon as it mounts, so the URL is read inside the predicate, when the
  // navigation event fires. Reading it after the await could already miss the parameter.
  const navigatedWithScrollTop = page.waitForEvent("framenavigated", (frame) => {
    if (frame !== page.mainFrame()) {
      return false;
    }
    const url = frame.url();
    if (!url.endsWith("/cv?search=TypeScript&scrollTop=true")) {
      return false;
    }
    observedScrollTopUrls.set(page, url);
    return true;
  });
  await pill.click();
  await navigatedWithScrollTop;
});

When("the visitor clears the search box", async ({ page }) => {
  await page.getByRole("button", { name: "Clear search" }).click();
});

Then("the search box is empty", async ({ page }) => {
  await expect(page.getByPlaceholder(/Search skills, languages, or frameworks/iu)).toHaveValue("");
});

// @scenario specs/behaviours/search.feature: Clearing the search box empties the term and removes it from the URL
Then(String.raw`the URL becomes \/`, async ({ page }) => {
  await expect.poll(() => new URL(page.url()).pathname + new URL(page.url()).search).toBe("/");
});

When('a visitor opens the personal projects page with search term "typescript"', async ({ page }) => {
  await page.goto("/personal-projects?search=typescript");
  await page.waitForLoadState("load");
});

Then("the projects that name TypeScript are listed", async ({ page }) => {
  const cards = page.locator('[id^="project-"]');
  await expect(
    cards
      .locator("mark")
      .filter({ hasText: /^typescript$/iu })
      .first(),
  ).toBeVisible();
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);
  await Promise.all(
    Array.from({ length: count }, async (_unused, index) => expect(cards.nth(index)).toContainText(/TypeScript/iu)),
  );
});

When('a visitor opens the CV page with search term "typescript"', async ({ page }) => {
  await page.goto("/cv?search=typescript");
  await page.waitForLoadState("load");
});

// @scenario specs/behaviours/search.feature: Search ignores letter case on the personal projects page and the CV
Then("the CV entries that name TypeScript are listed", async ({ page }) => {
  await expect(
    page
      .locator("mark")
      .filter({ hasText: /^typescript$/iu })
      .first(),
  ).toBeVisible();
});
