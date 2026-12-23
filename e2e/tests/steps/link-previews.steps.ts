import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

const { When, Then } = createBdd();

interface PreviewHead {
  canonical: string | null;
  title: string;
  description: string | null;
  ogImage: string | null;
  twitterImage: string | null;
}

// The pages a link-preview crawler reads: the home, CV, and projects routes.
const previewPaths = ["/", "/cv", "/personal-projects"];
const observedHeads = new WeakMap<Page, PreviewHead[]>();

When("a link-preview crawler reads a page of the site", async ({ page }) => {
  const heads: PreviewHead[] = [];
  for (const path of previewPaths) {
    await page.goto(path);
    await page.waitForLoadState("load");
    heads.push(
      await page.evaluate(() => {
        const content = (selector: string) => document.querySelector(selector)?.getAttribute("content") ?? null;
        return {
          canonical: content('meta[property="og:url"]'),
          title: document.title,
          description: content('meta[name="description"]'),
          ogImage: content('meta[property="og:image"]'),
          twitterImage: content('meta[name="twitter:image"]'),
        };
      }),
    );
  }
  observedHeads.set(page, heads);
});

Then(String.raw`the page names https:\/\/wahidyankf.com as its canonical address`, async ({ page }) => {
  const heads = observedHeads.get(page);
  expect(heads).toHaveLength(previewPaths.length);
  for (const head of heads ?? []) {
    expect(head.canonical).toBe("https://wahidyankf.com");
  }
});

Then("the page carries its own title and a description", async ({ page }) => {
  const heads = observedHeads.get(page);
  expect(heads).toHaveLength(previewPaths.length);
  for (const head of heads ?? []) {
    expect(head.title.length).toBeGreaterThan(0);
    expect(head.description?.length ?? 0).toBeGreaterThan(0);
  }
});

// @scenario specs/behaviours/link-previews.feature: Every page carries the metadata that link previews read
Then("the page carries a preview image for link cards", async ({ page }) => {
  const heads = observedHeads.get(page);
  expect(heads).toHaveLength(previewPaths.length);
  for (const head of heads ?? []) {
    expect(head.ogImage).toBeTruthy();
    expect(head.twitterImage).toBeTruthy();
  }
});
