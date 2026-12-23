import { filterItems } from "@/features/search/core/search";

export interface Project {
  readonly title: string;
  readonly description: string;
  readonly period: string;
  readonly details: readonly string[];
  readonly skills: readonly string[];
  readonly programmingLanguages: readonly string[];
  readonly frameworks: readonly string[];
  readonly aiSkills: readonly string[];
  readonly links: Readonly<Record<string, string>>;
}

export const projects: Project[] = [
  {
    aiSkills: ["AI-Agent Orchestration", "AI Engineering"],
    description:
      "A pre-alpha, open-source platform for researching and building trustworthy, Sharia-compliant enterprise products, built in public. Current work spans the OrganicLever productivity-tracker foundation, AyoKoding engineering research and learning, and reusable governance and quality automation across a polyglot Nx monorepo.",
    details: [
      "Enforces quality through Gherkin-driven spec coverage and three-level testing (unit, integration, E2E)",
      "AI-agent-orchestrated development workflow across the monorepo",
      "MIT licensed — fully open-source across all apps and libs",
    ],
    frameworks: [],
    links: {
      repository: "https://github.com/wahidyankf/ose-public",
      website: "https://oseplatform.com/",
    },
    period: "November 2025 - Present",
    programmingLanguages: ["TypeScript", "F#", "Rust"],
    skills: ["Monorepo", "Gherkin/BDD", "Software Testing"],
    title: "Open Sharia Enterprise (OSE)",
  },
  {
    aiSkills: ["AI Engineering"],
    description:
      "A privately hosted Phoenix LiveView family assistant for local Codex sessions, with role-gated repository access and test-backed safety controls.",
    details: [
      "Chat is read-only by default; explicit role-gated repository writes are opt-in",
      "Safeguards for accounts with the children role",
      "Session-reset safety",
      "Covered by unit, integration, and browser tests",
    ],
    frameworks: ["Phoenix LiveView"],
    links: {
      repository: "https://github.com/wahidyankf/beaver-nest",
    },
    period: "July 2026 - Present",
    programmingLanguages: ["Elixir", "SQL"],
    skills: ["Software Testing"],
    title: "BeaverNest",
  },
  {
    aiSkills: [],
    description:
      "A free educational platform for software engineering, featuring a blog and YouTube channel. Created to learn in public and give back to the community.",
    details: [
      "Comprehensive learning resources for software engineering",
      "Public learning platform to share knowledge",
      "Includes a YouTube channel for video content",
    ],
    frameworks: ["Next.js"],
    links: {
      YouTube: "https://www.youtube.com/@AyoKoding",
      repository: "https://github.com/organiclever/ayokoding",
      website: "https://ayokoding.com/",
    },
    period: "June 2020 - Present",
    programmingLanguages: ["TypeScript"],
    skills: ["Software Engineering Education", "Software Testing"],
    title: "AyoKoding",
  },
  {
    aiSkills: [],
    description: "A web application focused on team and personal productivity (in progress).",
    details: [
      "Aims to improve team collaboration",
      "Enhances personal productivity",
      "Web-based application for easy access",
    ],
    frameworks: ["Next.js", "Effect TS", "XState"],
    links: {
      website: "https://www.organiclever.com/",
    },
    period: "February 2026 - Present",
    programmingLanguages: ["TypeScript", "F#"],
    skills: ["Software Testing"],
    title: "OrganicLever",
  },
];

// The order the project links are shown in; the record's keys are sorted in source.
export const PROJECT_LINK_ORDER: readonly string[] = ["repository", "website", "YouTube"];

export type ProjectFilter = string;

/**
 * Filters the project list by one free-text term, matched against every field
 * a reader would plausibly search by: the title, the description, the details,
 * and each of the three skill lists. The searchable fields are spelled out
 * rather than derived from the type, which makes adding a field to `Project` a
 * deliberate decision about whether it should be searchable.
 *
 * @param {readonly Project[]} items - The projects to filter.
 * @param {ProjectFilter} filter - The search term and the keys to match.
 * @returns {Project[]} The projects that match.
 */
export function filterProjects(items: readonly Project[], filter: ProjectFilter): readonly Project[] {
  return filterItems(items, filter, [
    "title",
    "description",
    "details",
    "skills",
    "programmingLanguages",
    "frameworks",
    "aiSkills",
  ]);
}
