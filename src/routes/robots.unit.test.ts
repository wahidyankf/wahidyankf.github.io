import { describe, expect, it } from "vitest";
import { serializeRobots } from "@/features/seo/core/seo";
import { Route, robotsResponse } from "./robots[.]txt";

// Named values that the checks below compare against.
const NUMBER_200 = 200;

// The GET handler a server route declares in its handlers map; a single handler function declares none.
function getHandler(): unknown {
  const handlers = Route.options.server?.handlers;
  return typeof handlers === "function" ? undefined : handlers?.GET;
}

describe("robots.txt server route", () => {
  it("routes GET /robots.txt to the crawler directives", () => {
    const get = getHandler();
    expect(get).toBe(robotsResponse);
  });

  it("serves the crawler directives as plain text", async () => {
    const response = await robotsResponse();
    expect(response).toBeInstanceOf(Response);
    expect(response.status).toBe(NUMBER_200);
    expect(response.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    await expect(response.text()).resolves.toBe(serializeRobots());
  });
});
