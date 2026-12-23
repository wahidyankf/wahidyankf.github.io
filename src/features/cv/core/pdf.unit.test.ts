import { describe, it, expect } from "vitest";
import { buildCvPdfDocument } from "./pdf";
import type { CVEntry } from "./data";

const fixture: CVEntry[] = [
  {
    details: ["Summary paragraph one.", "Summary paragraph two."],
    links: {
      credential: "https://example.com/credential",
      email: "example@example.com",
      github: "https://github.com/example",
      linkedin: "https://linkedin.com/in/example",
      website: "https://example.com",
    },
    organization: "",
    period: "",
    title: "About Me",
    type: "about",
  },
  {
    aiSkills: ["AI-augmented SDLC"],
    details: ["Did engineering work."],
    frameworks: ["Next.js"],
    organization: "Example Co",
    period: "January 2020 - Present",
    programmingLanguages: ["TypeScript"],
    skills: ["Leadership"],
    title: "Software Engineer",
    type: "work",
  },
  {
    details: ["Field of study: Engineering"],
    organization: "Example University",
    period: "2010 - 2014",
    title: "B.Eng.",
    type: "education",
  },
  {
    details: ["Credential ID: abc123"],
    organization: "Example Institute",
    period: "June 2021",
    title: "Example Certification",
    type: "certification",
  },
  {
    details: ["Associated with: Example role"],
    organization: "Example Institute",
    period: "October 2021",
    title: "Example Award",
    type: "honor",
  },
  {
    details: ["English|Full professional proficiency", "French|Elementary proficiency"],
    organization: "",
    period: "",
    title: "Languages",
    type: "language",
  },
];

describe("buildCvPdfDocument", () => {
  it("carries the fixed name and tagline used across the site's metadata", () => {
    const doc = buildCvPdfDocument(fixture);
    expect(doc.name).toBe("Wahidyan Kresna Fridayoka");
    expect(doc.tagline).toBe("Engineering Leader — Digital Banking, Fintech & RegTech");
  });

  it("builds the contact line from the about entry's known links only", () => {
    const doc = buildCvPdfDocument(fixture);
    expect(doc.contactLine).toBe(
      "GitHub: https://github.com/example   |   LinkedIn: https://linkedin.com/in/example   |   Website: https://example.com   |   Email: example@example.com",
    );
  });

  it("pulls the about entry's details into the summary", () => {
    const doc = buildCvPdfDocument(fixture);
    expect(doc.summary).toEqual(["Summary paragraph one.", "Summary paragraph two."]);
  });

  it("shapes work entries into experience sections with joined meta lines", () => {
    const doc = buildCvPdfDocument(fixture);
    expect(doc.experience).toEqual([
      {
        details: ["Did engineering work."],
        meta: [
          "Skills: Leadership",
          "Programming Languages: TypeScript",
          "Frameworks: Next.js",
          "AI Skills: AI-augmented SDLC",
        ],
        organization: "Example Co",
        period: "January 2020 - Present",
        title: "Software Engineer",
      },
    ]);
  });

  it("omits meta lines for fields the entry does not have", () => {
    const doc = buildCvPdfDocument(fixture);
    expect(doc.education).toEqual([
      {
        details: ["Field of study: Engineering"],
        meta: [],
        organization: "Example University",
        period: "2010 - 2014",
        title: "B.Eng.",
      },
    ]);
    expect(doc.honors).toEqual([
      {
        details: ["Associated with: Example role"],
        meta: [],
        organization: "Example Institute",
        period: "October 2021",
        title: "Example Award",
      },
    ]);
  });

  it("does not surface certification entries in the PDF model", () => {
    const doc = buildCvPdfDocument(fixture);
    expect(doc).not.toHaveProperty("certifications");
  });

  it("splits the pipe-delimited language entry into name/proficiency pairs", () => {
    const doc = buildCvPdfDocument(fixture);
    expect(doc.languages).toEqual([
      { name: "English", proficiency: "Full professional proficiency" },
      { name: "French", proficiency: "Elementary proficiency" },
    ]);
  });

  it("returns empty collections when the about or language entries are absent", () => {
    const workOnly = fixture.filter((entry) => entry.type === "work");
    const doc = buildCvPdfDocument(workOnly);
    expect(doc.contactLine).toBe("");
    expect(doc.summary).toEqual([]);
    expect(doc.languages).toEqual([]);
  });
});
