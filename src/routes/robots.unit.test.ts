import { describe, expect, it } from "vitest";
import { serializeRobots } from "@/features/seo/core/seo";
import { Route, robotsResponse } from "./robots[.]txt";

// Named values that the checks below compare against.
const NUMBER_200 = 200;

describe("robots.txt server route", () => {
  it("routes GET /robots.txt to the crawler directives", () => {
    const handlers = Route.options.server?.handlers;
    const get = typeof handlers === "function" ? undefined : handlers?.GET;
    expect(get).toBe(robotsResponse);
  });

  it("serves the crawler directives as plain text", async () => {
    const response = await robotsResponse();
    expect(response).toBeInstanceOf(Response);
    expect(response.status).toBe(NUMBER_200);
    expect(response.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    expect(await response.text()).toBe(serializeRobots());
  });
});
