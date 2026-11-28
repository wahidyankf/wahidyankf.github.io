import { describe, expect, it } from "vitest";
import { getRouter } from "./router";
import { routeTree } from "./routeTree.gen";

describe("getRouter", () => {
  it("builds the router over the generated route tree", () => {
    expect(getRouter().options.routeTree).toBe(routeTree);
  });

  it("restores the scroll position on navigation", () => {
    expect(getRouter().options.scrollRestoration).toBe(true);
  });

  it("builds a fresh router on each call", () => {
    expect(getRouter()).not.toBe(getRouter());
  });
});
