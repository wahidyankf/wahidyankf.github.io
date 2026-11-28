import { describe, expect, it, vi } from "vitest";
import { copyNotFoundPage } from "./copy-404.mjs";

describe("copyNotFoundPage", () => {
  it("copies the prerendered not-found page to the host's fallback filename", () => {
    const copy = vi.fn();
    const log = vi.fn();
    copyNotFoundPage("/app", copy, log);
    expect(copy).toHaveBeenCalledWith("/app/.output/public/404/index.html", "/app/.output/public/404.html");
    expect(log).toHaveBeenCalledWith("Copied the prerendered not-found page to 404.html.");
  });
});
