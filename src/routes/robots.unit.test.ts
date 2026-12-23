import { describe, expect, it } from "vitest";
import { serializeRobots } from "@/features/seo/core/seo";
import { robotsResponse } from "./robots[.]txt";

// Named values that the checks below compare against.
const NUMBER_200 = 200;

describe("robots.txt server route", () => {
  it("serves the crawler directives as plain text", async () => {
    const response = await robotsResponse();
    expect(response.status).toBe(NUMBER_200);
    expect(response.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    expect(await response.text()).toBe(serializeRobots());
  });
});
