import { present } from "@/test/narrow";
import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { CvContent } from "./cv-content";
import { cvData } from "@/features/cv/core/data";

// The employment line is the one place a work entry prints its type, location, and location type together.
// This file reads the real data, which the incomplete-entry file replaces, so a page that stops printing the
// line fails here.
vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    useRouter: () => ({ history: { push: vi.fn<(path: string) => void>(), replace: vi.fn<(path: string) => void>() } }),
  };
});

vi.mock("@/features/app-shell/shell/navigation", () => ({
  Navigation: () => React.createElement("div", { "data-testid": "navigation" }, "Navigation"),
}));

vi.stubGlobal("scrollTo", vi.fn());

// A work entry that names its employment type, location, and location type, so the printed line is complete.
const isCompleteWork = (entry: (typeof cvData)[number]): boolean =>
  entry.type === "work" &&
  entry.employmentType !== undefined &&
  entry.location !== undefined &&
  entry.locationType !== undefined;

describe("cvContent employment line", () => {
  it("prints the employment type, location, and location type of a complete work entry", () => {
    const work = present(
      cvData.find((entry) => isCompleteWork(entry)),
      "the CV record has no complete work entry",
    );
    const line = `${work.employmentType} | ${work.location} | ${work.locationType}`;
    render(<CvContent />);
    expect(document.body.textContent).toContain(line);
  });
});
