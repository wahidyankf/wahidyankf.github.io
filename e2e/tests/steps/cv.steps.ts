import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";

const { When, Then } = createBdd();

When("a visitor opens the CV page", async ({ page }) => {
  await page.goto("/cv");
  await page.waitForLoadState("load");
});

// @scenario specs/behaviours/cv.feature: CV renders the Curriculum Vitae heading
Then('the H1 shows "Curriculum Vitae"', async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1, name: /Curriculum Vitae/u })).toBeVisible();
});

// @scenario specs/behaviours/cv.feature: CV renders a search input
Then('a search input with placeholder "Search CV entries..." is visible', async ({ page }) => {
  await expect(page.getByPlaceholder(/Search CV entries/iu)).toBeVisible();
});

// @scenario specs/behaviours/cv.feature: CV renders the Highlights section header
Then('a "Highlights" section header is visible', async ({ page }) => {
  await expect(page.getByRole("heading", { name: /Highlights/iu })).toBeVisible();
});

When('a visitor opens the CV page with search term "TypeScript" and scrollTop true', async ({ page }) => {
  await page.goto("/cv?search=TypeScript&scrollTop=true");
  await page.waitForLoadState("load");
});

// @scenario specs/behaviours/cv.feature: CV cross-linked via scrollTop query scrolls into the entries
Then("the page scrolls past Highlights into the matching entries", async ({ page }) => {
  await expect(page.getByRole("heading", { name: /Highlights/iu })).toHaveCount(0);
  await expect(
    page
      .locator("mark")
      .filter({ hasText: /^TypeScript$/u })
      .first(),
  ).toBeVisible();
  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBe(0);
});

// @scenario specs/behaviours/cv.feature: CV offers a downloadable PDF
Then(String.raw`a "Download CV \(PDF\)" link pointing at the generated PDF is visible`, async ({ page }) => {
  const downloadLink = page.getByRole("link", {
    name: /Download CV \(PDF\)/u,
  });
  await expect(downloadLink).toBeVisible();
  await expect(downloadLink).toHaveAttribute("href", "/wahidyankf-kresna-fridayoka-cv.pdf");
});

When('the visitor types "GudangAda" in the CV search box', async ({ page }) => {
  await page.getByPlaceholder(/Search CV entries/iu).fill("GudangAda");
});

Then('the CV entries for "GudangAda" are shown', async ({ page }) => {
  await expect(
    page
      .locator("mark")
      .filter({ hasText: /^GudangAda$/u })
      .first(),
  ).toBeVisible();
});

// @scenario specs/behaviours/cv.feature: Typing in the CV search box shows the matching entries and hides the rest
Then('the CV entries for "Hijra" are hidden', async ({ page }) => {
  await expect(page.getByText("Hijra")).toHaveCount(0);
});
