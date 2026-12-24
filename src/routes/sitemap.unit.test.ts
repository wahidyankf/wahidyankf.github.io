import { describe, expect, it } from "vitest";
import { serializeSitemap } from "@/features/seo/core/seo";
import { Route, sitemapResponse } from "./sitemap[.]xml";

// Named values that the checks below compare against.
const NUMBER_200 = 200;

// The GET handler a server route declares in its handlers map; a single handler function declares none.
function getHandler(): unknown {
  const handlers = Route.options.server?.handlers;
  return typeof handlers === "function" ? undefined : handlers?.GET;
}

describe("sitemap.xml server route", () => {
  it("routes GET /sitemap.xml to the route catalogue", () => {
    const get = getHandler();
    expect(get).toBe(sitemapResponse);
  });

  it("serves the route catalogue as XML", async () => {
    const response = await sitemapResponse();
    expect(response).toBeInstanceOf(Response);
    expect(response.status).toBe(NUMBER_200);
    expect(response.headers.get("Content-Type")).toBe("application/xml; charset=utf-8");
    await expect(response.text()).resolves.toBe(serializeSitemap());
  });
});
