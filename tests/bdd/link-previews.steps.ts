import path from "node:path";
import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";
import { Route as RootRoute } from "@/routes/__root";
import { Route as NotFoundRoute } from "@/routes/404";
import { Route as CvRoute } from "@/routes/cv";
import { Route as HomeRoute } from "@/routes/index";
import { Route as PersonalProjectsRoute } from "@/routes/personal-projects";

type HeadEntry = Record<string, unknown>;
interface HeadSource {
  options: { head?: (context: never) => unknown };
}

const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/link-previews.feature"));

const pages: HeadSource[] = [HomeRoute, CvRoute, PersonalProjectsRoute, NotFoundRoute];

async function headEntries(source: HeadSource): Promise<HeadEntry[]> {
  const head = (await source.options.head?.({} as never)) as { meta?: HeadEntry[] } | undefined;
  return head?.meta ?? [];
}

// The root head applies to every page, so a page's effective head is the root's entries followed by its own.
async function effectiveHeads(): Promise<HeadEntry[][]> {
  const root = await headEntries(RootRoute);
  return Promise.all(pages.map(async (page) => [...root, ...(await headEntries(page))]));
}

function metaValue(entries: HeadEntry[], key: string): unknown {
  return entries.find((entry) => entry.name === key || entry.property === key)?.content;
}

describeFeature(feature, ({ Scenario, Background }) => {
  Background(({ Given }) => {
    Given("the app is running", () => {
      globalThis.history.replaceState({}, "", "/");
    });
  });

  Scenario("Every page carries the metadata that link previews read", ({ When, Then, And }) => {
    let heads: HeadEntry[][] = [];

    When("a link-preview crawler reads a page of the site", async () => {
      heads = await effectiveHeads();
    });

    Then("the page names https://wahidyankf.com as its canonical address", () => {
      expect(heads).toHaveLength(pages.length);
      for (const entries of heads) {
        expect(metaValue(entries, "og:url")).toBe("https://wahidyankf.com");
      }
    });

    And("the page carries its own title and a description", () => {
      for (const entries of heads) {
        expect(entries.some((entry) => typeof entry.title === "string" && entry.title.length > 0)).toBe(true);
        const description = metaValue(entries, "description");
        expect(typeof description === "string" && description.length > 0).toBe(true);
      }
    });

    // @scenario specs/behaviours/link-previews.feature: Every page carries the metadata that link previews read
    And("the page carries a preview image for link cards", () => {
      for (const entries of heads) {
        expect(metaValue(entries, "og:image")).toBeTruthy();
        expect(metaValue(entries, "twitter:image")).toBeTruthy();
      }
    });
  });
});
