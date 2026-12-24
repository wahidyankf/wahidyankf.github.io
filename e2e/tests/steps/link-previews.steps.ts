import { createBdd } from "playwright-bdd";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { inSequence } from "./sequence";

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
  await inSequence(previewPaths, async (path) => {
    await page.goto(path);
    await page.waitForLoadState("load");
    heads.push(
      await page.evaluate(() => ({
        canonical: document.querySelector('meta[property="og:url"]')?.getAttribute("content") ?? null,
        description: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? null,
        ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute("content") ?? null,
        title: document.title,
        twitterImage: document.querySelector('meta[name="twitter:image"]')?.getAttribute("content") ?? null,
      })),
    );
  });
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
