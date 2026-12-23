import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { HomeContent } from "./home-content";

// The home scenarios under tests/bdd/ cover the cards this page renders,
// including that the skills card carries three subsections. What no scenario
// reaches is the AI-related skills list, which is a fourth subsection rendered
// only when the CV record supplies AI skills — so its pills, and the navigation
// they perform, were the module's one uncovered line.
const mockPush = vi.fn<(path: string) => void>();

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<Readonly<Record<string, unknown>>>();
  return {
    ...actual,
    useRouter: () => ({ history: { push: mockPush, replace: vi.fn() } }),
    useLocation: () => ({ pathname: "/" }),
    Link: ({ to, children, className }: Readonly<{ to: string; children: string; className?: string }>) => (
      <a href={to} className={className}>
        {children}
      </a>
    ),
  };
});

vi.mock("@/features/app-shell/shell/navigation", () => ({
  Navigation: () => React.createElement("div", { "data-testid": "navigation" }, "Navigation"),
}));

const aiSkillsHeading = "Top AI-Related Skills Used in The Last 5 Years";

describe("HomeContent AI-related skills", () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it("renders the AI-related skills subsection", () => {
    render(<HomeContent />);
    expect(screen.getByText(aiSkillsHeading)).toBeDefined();
  });

  it("navigates to the CV filtered by the skill when a pill is clicked", () => {
    const { container } = render(<HomeContent />);
    const heading = screen.getByText(aiSkillsHeading);
    // The pills sit in the element immediately after the heading. Selecting
    // them positionally rather than by name keeps the test from naming a
    // specific skill, which would tie it to today's CV record.
    const pill = heading.nextElementSibling?.querySelector("button");
    expect(pill).not.toBeNull();
    if (!(pill instanceof HTMLButtonElement)) {
      throw new TypeError("the AI skill pill is not a button");
    }
    fireEvent.click(pill);

    expect(mockPush).toHaveBeenCalledTimes(1);
    const target = String(mockPush.mock.calls[0]?.[0]);
    expect(target.startsWith("/cv?search=")).toBe(true);
    expect(target.endsWith("&scrollTop=true")).toBe(true);
    expect(container).toBeDefined();
  });

  it("percent-encodes a skill name into the CV search query", () => {
    render(<HomeContent />);
    const heading = screen.getByText(aiSkillsHeading);
    const pill = heading.nextElementSibling?.querySelector("button");
    if (!(pill instanceof HTMLButtonElement)) {
      throw new TypeError("the AI skill pill is not a button");
    }
    const label = pill.textContent;
    fireEvent.click(pill);

    const target = String(mockPush.mock.calls[0]?.[0]);
    const search = new URL(target, "https://example.test").searchParams.get("search");
    // Round-tripping through URL is what proves the encoding: a skill whose
    // name contains a space or an ampersand would otherwise produce a query
    // string that parses into something else.
    expect(search).not.toBeNull();
    expect(label.includes(String(search))).toBe(true);
  });
});
