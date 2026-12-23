import { describe, expect, it } from "vitest";
import { serializeSitemap } from "@/features/seo/core/seo";
import { sitemapResponse } from "./sitemap[.]xml";

// Named values that the checks below compare against.
const NUMBER_200 = 200;

describe("sitemap.xml server route", () => {
  it("serves the route catalogue as XML", async () => {
    const response = await sitemapResponse();
    expect(response.status).toBe(NUMBER_200);
    expect(response.headers.get("Content-Type")).toBe("application/xml; charset=utf-8");
    expect(await response.text()).toBe(serializeSitemap());
  });
});
