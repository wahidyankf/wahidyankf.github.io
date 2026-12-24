import { contactLinkEntries } from "./data";
import type { CVEntry } from "./data";

export interface CvPdfSection {
  readonly title: string;
  readonly organization: string;
  readonly period: string;
  readonly details: readonly string[];
  readonly meta: readonly string[];
}

export interface CvPdfLanguage {
  readonly name: string;
  readonly proficiency: string;
}

export interface CvPdfDocumentModel {
  readonly name: string;
  readonly tagline: string;
  readonly contactLine: string;
  readonly summary: readonly string[];
  readonly experience: readonly CvPdfSection[];
  readonly education: readonly CvPdfSection[];
  readonly honors: readonly CvPdfSection[];
  readonly languages: readonly CvPdfLanguage[];
}

const CONTACT_LABELS: Record<string, string> = {
  email: "Email",
  github: "GitHub",
  linkedin: "LinkedIn",
  website: "Website",
};

const toSection = (entry: CVEntry): CvPdfSection => ({
  details: entry.details,
  meta: [
    (entry.skills?.length ?? 0) > 0 ? `Skills: ${entry.skills?.join(", ")}` : "",
    (entry.programmingLanguages?.length ?? 0) > 0
      ? `Programming Languages: ${entry.programmingLanguages?.join(", ")}`
      : "",
    (entry.frameworks?.length ?? 0) > 0 ? `Frameworks: ${entry.frameworks?.join(", ")}` : "",
    (entry.aiSkills?.length ?? 0) > 0 ? `AI Skills: ${entry.aiSkills?.join(", ")}` : "",
  ].filter((line): line is string => line.length > 0),
  organization: entry.organization,
  period: entry.period,
  title: entry.title,
});

const toLanguage = (detail: string): CvPdfLanguage => {
  const parts = detail.split("|");
  return { name: parts.at(0) ?? detail, proficiency: parts.at(1) ?? "" };
};

export const buildCvPdfDocument = (data: readonly CVEntry[]): CvPdfDocumentModel => {
  const about = data.find((entry) => entry.type === "about");
  const languageEntry = data.find((entry) => entry.type === "language");

  const contactLine = contactLinkEntries(about?.links ?? {})
    .filter(([key]) => key in CONTACT_LABELS)
    .map(([key, value]) => `${CONTACT_LABELS[key]}: ${value}`)
    .join("   |   ");

  return {
    contactLine,
    education: data.filter((entry) => entry.type === "education").map((entry) => toSection(entry)),
    experience: data.filter((entry) => entry.type === "work").map((entry) => toSection(entry)),
    honors: data.filter((entry) => entry.type === "honor").map((entry) => toSection(entry)),
    languages: (languageEntry?.details ?? []).map((detail) => toLanguage(detail)),
    name: "Wahidyan Kresna Fridayoka",
    summary: about?.details ?? [],
    tagline: "Engineering Leader — Digital Banking, Fintech & RegTech",
  };
};
