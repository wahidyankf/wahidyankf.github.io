import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";

const { Then } = createBdd();

// @scenario specs/behaviours/not-found.feature: An unknown address shows the page-not-found message
Then('the page shows "404: This page could not be found."', async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1, name: "404: This page could not be found." })).toBeVisible();
});

Then("the browser tab is titled as a page that was not found", async ({ page }) => {
  await expect(page).toHaveTitle(/^Page not found \| /u);
});
