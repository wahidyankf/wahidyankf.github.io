import { describe, it, expect } from "vitest";
import { buildRobots, buildSitemap } from "./seo";

describe("sEO metadata routes", () => {
  it("advertises the canonical sitemap to crawlers", () => {
    expect(buildRobots()).toEqual({
      rules: [{ allow: "/", userAgent: "*" }],
      sitemap: "https://wahidyankf.com/sitemap.xml",
    });
  });

  it("lists every public portfolio route at the canonical domain", () => {
    expect(buildSitemap()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ url: "https://wahidyankf.com" }),
        expect.objectContaining({ url: "https://wahidyankf.com/cv" }),
        expect.objectContaining({
          url: "https://wahidyankf.com/personal-projects",
        }),
      ]),
    );
  });
});
