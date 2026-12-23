import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";

const { Given, When, Then } = createBdd();

Given("the app is running", async ({ request }) => {
  const response = await request.get("/");
  expect(response.ok()).toBe(true);
});

When("a visitor opens the home page", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("load");
});

// @scenario specs/behaviours/home.feature: Home renders the welcome heading
Then('the H1 shows "Welcome to My Portfolio"', async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1, name: /Welcome to My Portfolio/u })).toBeVisible();
});

// @scenario specs/behaviours/home.feature: Home renders the About Me card
Then("an About Me card is visible", async ({ page }) => {
  await expect(page.getByRole("heading", { name: /About Me/iu })).toBeVisible();
});

Then("a Skills & Expertise card is visible", async ({ page }) => {
  await expect(page.getByRole("heading", { name: /Skills & Expertise/iu })).toBeVisible();
});

Then('the card has a "Top Skills Used in The Last 5 Years" subsection', async ({ page }) => {
  await expect(page.getByText(/Top Skills Used in The Last 5 Years/iu)).toBeVisible();
});

Then('the card has a "Top Programming Languages Used in The Last 5 Years" subsection', async ({ page }) => {
  await expect(page.getByText(/Top Programming Languages Used in The Last 5 Years/iu)).toBeVisible();
});

// @scenario specs/behaviours/home.feature: Home renders the Skills & Expertise card with three subsections
Then('the card has a "Top Frameworks & Libraries Used in The Last 5 Years" subsection', async ({ page }) => {
  await expect(page.getByText(/Top Frameworks & Libraries Used in The Last 5 Years/iu)).toBeVisible();
});

Then("a Quick Links card is visible", async ({ page }) => {
  await expect(page.getByRole("heading", { name: /Quick Links/iu })).toBeVisible();
});

Then(String.raw`the card contains a "View My CV" link to \/cv`, async ({ page }) => {
  const link = page.getByRole("link", { name: /View My CV/iu });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "/cv");
});

// @scenario specs/behaviours/home.feature: Home renders the Quick Links card with two internal links
Then(String.raw`the card contains a "Browse My Independent Projects" link to \/personal-projects`, async ({ page }) => {
  const link = page.getByRole("link", {
    name: /Browse My Independent Projects/iu,
  });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "/personal-projects");
});

Then("a Connect With Me card is visible", async ({ page }) => {
  await expect(page.getByRole("heading", { name: /Connect With Me/iu })).toBeVisible();
});

// @scenario specs/behaviours/home.feature: Home renders the Connect With Me card with five external links
Then("the card has Github, GithubOrg, Linkedin, Website, and Email links", async ({ page }) => {
  const names = [/Github/iu, /GithubOrg/iu, /Linkedin/iu, /Website/iu, /Email/iu];
  await Promise.all(names.map(async (name) => expect(page.getByRole("link", { name }).first()).toBeVisible()));
});
