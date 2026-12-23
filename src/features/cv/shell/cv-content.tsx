import { Navigation } from "@/features/app-shell/shell/navigation";
import { filterItems } from "@/features/search/core/search";
import {
  Award,
  Briefcase,
  Download,
  FileCheck,
  Globe,
  GraduationCap,
  Languages,
  Mail,
  Sparkles,
  Star,
  ToggleLeft,
  ToggleRight,
  User,
  Code,
  Package,
} from "lucide-react";
import { GithubIcon, LinkedinIcon } from "@/features/ui/shell/brand-icons";
import { useState, useEffect } from "react";
import type { ReactElement, ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import {
  cvData,
  parseDate,
  calculateDuration,
  formatDuration,
  calculateTotalDuration,
  getTopSkillsLastFiveYears,
  getTopLanguagesLastFiveYears,
  getTopFrameworksLastFiveYears,
  getTopAISkillsLastFiveYears,
  contactLinkEntries,
} from "@/features/cv/core/data";
import type { CVEntry } from "@/features/cv/core/data";
import { projects } from "@/features/personal-projects/core/projects";
import { SearchComponent, HighlightText } from "@/features/ui/shell";
import { parseMarkdownLinks } from "@/features/cv/shell/markdown";
// The years of the recent-only window.
const WINDOW_YEARS = 5;

// The labels that the links of a CV entry carry, by link key.
const LINK_LABELS: Readonly<Record<string, string>> = {
  credential: "View Credential",
  email: "Email",
  github: "GitHub",
  githubOrg: "GitHub (Org)",
  linkedin: "LinkedIn",
  website: "Website",
};

// The start of a period entry, as a time in milliseconds, and the text of its end.
const startTime = (period: string): number => parseDate(period.split(" - ").at(0) ?? "").getTime();
const endText = (period: string): string => period.split(" - ").at(1) ?? "";

// Orders entries most recent first, by the start of their period.
const byRecency = (a: CVEntry, b: CVEntry): number => startTime(b.period) - startTime(a.period);

const linkLabel = (key: string): string => (Object.hasOwn(LINK_LABELS, key) ? (LINK_LABELS[key] ?? key) : key);

// Update the type definition for topSkills, topLanguages, and topFrameworks
interface TopItem {
  readonly name: string;
  readonly duration: number;
}

// Add this new component
const ClickableItem = ({
  name,
  duration,
  icon,
  searchTerm,
  handleItemClick,
  showDuration = true,
}: Readonly<{
  name: string;
  duration: number;
  icon: ReactNode;
  searchTerm: string;
  handleItemClick: (item: string) => void;
  showDuration?: boolean;
}>): ReactElement => (
  <button
    type="button"
    onClick={() => {
      handleItemClick(name);
    }}
    className="group flex w-full items-center justify-between bg-gray-800 px-2 py-1 text-sm text-green-400 transition-colors duration-200 hover:bg-gray-700"
  >
    <div className="flex items-center">
      {icon}
      <span className="transition-colors duration-200 group-hover:text-white">
        <HighlightText text={name} searchTerm={searchTerm} />
      </span>
    </div>
    {showDuration && (
      <span className="text-xs text-green-300 transition-colors duration-200 group-hover:text-white">
        (total: <HighlightText text={formatDuration(duration)} searchTerm={searchTerm} />)
      </span>
    )}
  </button>
);

// Update the DynamicSkillsComponent
const DynamicSkillsComponent = ({
  aiSkills,
  skills,
  languages,
  frameworks,
  searchTerm,
  handleItemClick,
}: Readonly<{
  aiSkills: readonly TopItem[];
  skills: readonly TopItem[];
  languages: readonly TopItem[];
  frameworks: readonly TopItem[];
  searchTerm: string;
  handleItemClick: (item: string) => void;
}>): ReactElement => (
  <>
    {aiSkills.length > 0 && (
      <>
        <h4 className="mt-4 mb-2 text-lg font-semibold text-yellow-400">
          Top AI-Related Skills Used in The Last 5 Years
        </h4>
        <ul className="mb-4 grid list-none grid-cols-1 gap-2 sm:grid-cols-2">
          {aiSkills.map(({ name, duration }) => (
            <li key={name}>
              <ClickableItem
                name={name}
                duration={duration}
                icon={<Sparkles className="mr-2 h-4 w-4 text-yellow-400" />}
                searchTerm={searchTerm}
                handleItemClick={handleItemClick}
              />
            </li>
          ))}
        </ul>
      </>
    )}
    <h4 className="mt-4 mb-2 text-lg font-semibold text-yellow-400">Top Skills Used in The Last 5 Years</h4>
    <ul className="mb-4 grid list-none grid-cols-1 gap-2 sm:grid-cols-2">
      {skills.map(({ name, duration }) => (
        <li key={name}>
          <ClickableItem
            name={name}
            duration={duration}
            icon={<Star className="mr-2 h-4 w-4 text-yellow-400" />}
            searchTerm={searchTerm}
            handleItemClick={handleItemClick}
          />
        </li>
      ))}
    </ul>
    <h4 className="mb-2 text-lg font-semibold text-yellow-400">Top Programming Languages Used in The Last 5 Years</h4>
    <ul className="mb-4 grid list-none grid-cols-1 gap-2 sm:grid-cols-2">
      {languages.map(({ name }) => (
        <li key={name}>
          <ClickableItem
            name={name}
            duration={0}
            icon={<Code className="mr-2 h-4 w-4 text-yellow-400" />}
            searchTerm={searchTerm}
            handleItemClick={handleItemClick}
            showDuration={false}
          />
        </li>
      ))}
    </ul>
    <h4 className="mb-2 text-lg font-semibold text-yellow-400">Top Frameworks & Libraries Used in The Last 5 Years</h4>
    <ul className="grid list-none grid-cols-1 gap-2 sm:grid-cols-2">
      {frameworks.map(({ name }) => (
        <li key={name}>
          <ClickableItem
            name={name}
            duration={0}
            icon={<Package className="mr-2 h-4 w-4 text-yellow-400" />}
            searchTerm={searchTerm}
            handleItemClick={handleItemClick}
            showDuration={false}
          />
        </li>
      ))}
    </ul>
  </>
);

// The skill, language, and framework lists of a work entry, each as clickable items.
const WorkSkillLists = ({
  entry,
  searchTerm,
  handleItemClick,
}: Readonly<{
  entry: CVEntry;
  searchTerm: string;
  handleItemClick: (item: string) => void;
}>): ReactElement => (
  <>
    {entry.aiSkills && entry.aiSkills.length > 0 && (
      <div className="mt-2">
        <h4 className="text-md font-semibold text-yellow-400">AI Skills:</h4>
        <ul className="mb-2 grid list-none grid-cols-2 gap-2">
          {entry.aiSkills.map((skill) => (
            <li key={skill}>
              <ClickableItem
                name={skill}
                duration={0}
                icon={<Sparkles className="mr-2 h-4 w-4 text-yellow-400" />}
                searchTerm={searchTerm}
                handleItemClick={handleItemClick}
                showDuration={false}
              />
            </li>
          ))}
        </ul>
      </div>
    )}
    {entry.skills && (
      <div className="mt-2">
        <h4 className="text-md font-semibold text-yellow-400">Skills:</h4>
        <ul className="mb-2 grid list-none grid-cols-2 gap-2">
          {entry.skills.map((skill) => (
            <li key={skill}>
              <ClickableItem
                name={skill}
                duration={0}
                icon={<Star className="mr-2 h-4 w-4 text-yellow-400" />}
                searchTerm={searchTerm}
                handleItemClick={handleItemClick}
                showDuration={false}
              />
            </li>
          ))}
        </ul>
      </div>
    )}
    {entry.programmingLanguages && (
      <div className="mt-2">
        <h4 className="text-md font-semibold text-yellow-400">Programming Languages:</h4>
        <ul className="mb-2 grid list-none grid-cols-2 gap-2">
          {entry.programmingLanguages.map((lang) => (
            <li key={lang}>
              <ClickableItem
                name={lang}
                duration={0}
                icon={<Code className="mr-2 h-4 w-4 text-yellow-400" />}
                searchTerm={searchTerm}
                handleItemClick={handleItemClick}
                showDuration={false}
              />
            </li>
          ))}
        </ul>
      </div>
    )}
    {entry.frameworks && (
      <div className="mt-2">
        <h4 className="text-md font-semibold text-yellow-400">Frameworks:</h4>
        <ul className="mb-2 grid list-none grid-cols-2 gap-2">
          {entry.frameworks.map((framework) => (
            <li key={framework}>
              <ClickableItem
                name={framework}
                duration={0}
                icon={<Package className="mr-2 h-4 w-4 text-yellow-400" />}
                searchTerm={searchTerm}
                handleItemClick={handleItemClick}
                showDuration={false}
              />
            </li>
          ))}
        </ul>
      </div>
    )}
  </>
);

// The external links of a CV entry, each opening in a new tab.
const EntryLinks = ({
  links,
  searchTerm,
}: Readonly<{ links: Readonly<Record<string, string>>; searchTerm: string }>): ReactElement => (
  <div className="mt-4 flex flex-wrap gap-4">
    {contactLinkEntries(links).map(([key, value]) => (
      <a
        key={key}
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center text-yellow-400 transition-colors duration-200 hover:text-green-400"
      >
        {key === "github" && <GithubIcon className="mr-1 h-4 w-4" />}
        {key === "githubOrg" && <GithubIcon className="mr-1 h-4 w-4" />}
        {key === "linkedin" && <LinkedinIcon className="mr-1 h-4 w-4" />}
        {key === "website" && <Globe className="mr-1 h-4 w-4" />}
        {key === "email" && <Mail className="mr-1 h-4 w-4" />}
        {key === "credential" && <FileCheck className="mr-1 h-4 w-4" />}
        <HighlightText text={linkLabel(key)} searchTerm={searchTerm} />
      </a>
    ))}
  </div>
);

// Update the CVEntryComponent
const CVEntryComponent = ({
  entry,
  searchTerm,
  topAISkills,
  topSkills,
  topLanguages,
  topFrameworks,
  handleItemClick,
}: Readonly<{
  entry: CVEntry;
  searchTerm: string;
  topAISkills?: readonly TopItem[];
  topSkills?: readonly TopItem[];
  topLanguages?: readonly TopItem[];
  topFrameworks?: readonly TopItem[];
  handleItemClick: (item: string) => void;
}>): ReactElement => (
  <div className="mb-4 border border-green-400 p-4">
    <h3 className="mb-2 text-lg text-yellow-400 sm:text-xl md:text-2xl">
      <HighlightText text={entry.title} searchTerm={searchTerm} />
    </h3>
    {entry.type === "education" && entry.organization !== "" && (
      <p className="mb-2 text-green-300">
        <HighlightText text={entry.organization} searchTerm={searchTerm} />
      </p>
    )}
    {entry.period !== "" && (
      <p className="mb-2 text-green-300">
        <HighlightText text={entry.period} searchTerm={searchTerm} />
        {entry.type === "work" && (
          <span className="ml-2 text-yellow-400">
            (
            <HighlightText text={formatDuration(calculateDuration(entry.period))} searchTerm={searchTerm} />)
          </span>
        )}
      </p>
    )}
    {entry.type === "work" &&
      (entry.employmentType ?? "") !== "" &&
      (entry.location ?? "") !== "" &&
      (entry.locationType ?? "") !== "" && (
        <p className="mb-2 text-green-200">
          <HighlightText
            text={`${entry.employmentType} | ${entry.location} | ${entry.locationType}`}
            searchTerm={searchTerm}
          />
        </p>
      )}
    {entry.type === "work" ? (
      <ul className="mb-2 list-inside list-disc text-green-200">
        {entry.details.map((detail) => (
          <li key={detail} className="mb-1">
            {parseMarkdownLinks(detail, searchTerm)}
          </li>
        ))}
      </ul>
    ) : (
      entry.details.map((detail) => (
        <p key={detail} className="mb-2 text-green-200">
          {parseMarkdownLinks(detail, searchTerm)}
        </p>
      ))
    )}
    {entry.type === "work" && (
      <WorkSkillLists entry={entry} searchTerm={searchTerm} handleItemClick={handleItemClick} />
    )}
    {entry.type === "about" && topAISkills && topSkills && topLanguages && topFrameworks && (
      <DynamicSkillsComponent
        aiSkills={topAISkills}
        skills={topSkills}
        languages={topLanguages}
        frameworks={topFrameworks}
        searchTerm={searchTerm}
        handleItemClick={handleItemClick}
      />
    )}
    {entry.links && <EntryLinks links={entry.links} searchTerm={searchTerm} />}
  </div>
);

const StickyHeader = ({ children }: Readonly<{ children: ReactNode }>): ReactElement => (
  <div className="sticky top-0 z-10 mb-4 bg-gray-900 py-2">{children}</div>
);

// Update the CVSection component
const CVSection = ({
  title,
  entries,
  icon,
  searchTerm,
  topAISkills,
  topSkills,
  topLanguages,
  topFrameworks,
  handleItemClick,
}: Readonly<{
  title: string;
  entries: readonly CVEntry[];
  icon: ReactNode;
  searchTerm: string;
  topAISkills?: readonly TopItem[];
  topSkills?: readonly TopItem[];
  topLanguages?: readonly TopItem[];
  topFrameworks?: readonly TopItem[];
  handleItemClick: (item: string) => void;
}>): ReactElement => (
  <div className="mb-8">
    <StickyHeader>
      <h2 className="flex items-center text-xl text-yellow-400 sm:text-2xl md:text-3xl">
        {icon}
        <span className="ml-2">
          <HighlightText text={title} searchTerm={searchTerm} />
        </span>
      </h2>
    </StickyHeader>
    {entries.map((entry) => (
      <CVEntryComponent
        key={`${entry.type}-${entry.organization}-${entry.period}-${entry.title}`}
        entry={entry}
        searchTerm={searchTerm}
        topAISkills={topAISkills}
        topSkills={topSkills}
        topLanguages={topLanguages}
        topFrameworks={topFrameworks}
        handleItemClick={handleItemClick}
      />
    ))}
  </div>
);

const isWithinLastFiveYears = (endDate: string): boolean => {
  const date = endDate === "Present" ? new Date() : parseDate(endDate);
  const fiveYearsAgo = new Date();
  fiveYearsAgo.setFullYear(fiveYearsAgo.getFullYear() - WINDOW_YEARS);
  return date >= fiveYearsAgo;
};

// The start and end of a period entry, as the time in milliseconds that each one falls at.
const periodOf = (period: string): { readonly start: number; readonly end: number } => {
  const endValue = endText(period);
  return {
    end: endValue === "Present" ? Date.now() : parseDate(endValue).getTime(),
    start: startTime(period),
  };
};

const WorkExperienceSection = ({
  entries,
  searchTerm,
  showRecentOnly,
  setShowRecentOnly,
  handleItemClick,
}: Readonly<{
  entries: readonly CVEntry[];
  searchTerm: string;
  showRecentOnly: boolean;
  setShowRecentOnly: (value: boolean) => void;
  handleItemClick: (item: string) => void;
}>): ReactElement => {
  const groups = new Map<string, CVEntry[]>();
  for (const entry of entries) {
    const bucket = groups.get(entry.organization) ?? [];
    bucket.push(entry);
    groups.set(entry.organization, bucket);
  }

  // Sort entries within each organization by date (most recent first)
  const groupedEntries: Record<string, CVEntry[]> = Object.fromEntries(
    [...groups].map(([org, orgEntries]) => [org, orgEntries.toSorted(byRecency)]),
  );

  // Sort organizations by the most recent job
  const sortedOrganizations = Object.keys(groupedEntries).toSorted(
    (a, b) => startTime(groupedEntries[b]?.[0]?.period ?? "") - startTime(groupedEntries[a]?.[0]?.period ?? ""),
  );

  // Calculate total duration for each organization and overall
  const organizationDurations: Record<string, string> = Object.fromEntries(
    sortedOrganizations.map((org) => [
      org,
      formatDuration(calculateTotalDuration((groupedEntries[org] ?? []).map((entry) => periodOf(entry.period)))),
    ]),
  );

  const totalWorkExperience = formatDuration(calculateTotalDuration(entries.map((entry) => periodOf(entry.period))));

  const filteredOrganizations = sortedOrganizations.filter((org) =>
    (groupedEntries[org] ?? []).some((entry) => !showRecentOnly || isWithinLastFiveYears(endText(entry.period))),
  );

  return (
    <div className="mb-8">
      <StickyHeader>
        <div className="flex items-center justify-between">
          <h2 className="flex items-center text-xl text-yellow-400 sm:text-2xl md:text-3xl">
            <Briefcase className="mr-2 h-6 w-6" />
            <HighlightText text="Work Experience" searchTerm={searchTerm} />
          </h2>
          <div className="flex items-center">
            <span className="mr-2 text-sm text-green-300">Show recent only (≤5 years)</span>
            <button
              type="button"
              onClick={() => {
                setShowRecentOnly(!showRecentOnly);
              }}
              className="text-yellow-400 transition-colors duration-200 hover:text-green-400"
              aria-label={showRecentOnly ? "Show all work experience" : "Show recent work experience only"}
            >
              {showRecentOnly ? <ToggleRight className="h-6 w-6" /> : <ToggleLeft className="h-6 w-6" />}
            </button>
          </div>
        </div>
        <div className="mt-2 text-sm text-green-300">
          Total: <HighlightText text={totalWorkExperience} searchTerm={searchTerm} />
        </div>
      </StickyHeader>
      {filteredOrganizations.map((organization) => (
        <div key={organization} className="mb-6 border border-green-400 p-4">
          <h3 className="mb-2 flex items-center justify-between text-lg text-yellow-400 sm:text-xl md:text-2xl">
            <span>
              <HighlightText text={organization} searchTerm={searchTerm} />
            </span>
            <span className="text-sm text-green-300">
              Total: <HighlightText text={organizationDurations[organization] ?? ""} searchTerm={searchTerm} />
            </span>
          </h3>
          {(groupedEntries[organization] ?? [])
            .filter((entry) => !showRecentOnly || isWithinLastFiveYears(endText(entry.period)))
            .map((entry) => (
              <CVEntryComponent
                key={`${entry.type}-${entry.organization}-${entry.period}-${entry.title}`}
                entry={entry}
                searchTerm={searchTerm}
                handleItemClick={handleItemClick}
              />
            ))}
        </div>
      ))}
    </div>
  );
};

/**
 * Renders the whole CV page: the search box, the recent-only filter, and every
 * dated section below them. The search term is mirrored into the URL query, so
 * a filtered view can be linked to and survives a reload; that mirroring is
 * why this component holds a router rather than keeping the term in local
 * state alone.
 *
 * @returns {ReactElement} The CV page.
 */
export function CvContent(): ReactElement {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");
  const [showRecentOnly, setShowRecentOnly] = useState(false);

  useEffect(() => {
    const syncSearchTerm = (): void => {
      setSearchTerm(new URLSearchParams(globalThis.location.search).get("search") ?? "");
    };

    syncSearchTerm();
    globalThis.addEventListener("popstate", syncSearchTerm);
    return () => {
      globalThis.removeEventListener("popstate", syncSearchTerm);
    };
  }, []);

  useEffect(() => {
    if (new URLSearchParams(globalThis.location.search).get("scrollTop") === "true") {
      window.scrollTo(0, 0);
      const newURL = new URL(globalThis.location.href);
      newURL.searchParams.delete("scrollTop");
      // The history API takes a relative target: handing it the absolute URL
      // above would navigate away from the page instead of cleaning the query.
      router.history.replace(`${newURL.pathname}${newURL.search}${newURL.hash}`);
    }
  }, [router]);

  const updateURL = (term: string): void => {
    const newURL = term ? `/cv?search=${encodeURIComponent(term)}` : "/cv";
    router.history.push(newURL);
  };

  const handleItemClick = (item: string): void => {
    setSearchTerm(item);
    updateURL(item);
    window.scrollTo(0, 0);
  };

  const filteredEntries = filterItems(cvData, searchTerm, [
    "title",
    "organization",
    "details",
    "skills",
    "programmingLanguages",
    "frameworks",
    "aiSkills",
  ]);

  const skillSources = [...cvData.filter((entry) => entry.type === "work"), ...projects];
  const topSkills = getTopSkillsLastFiveYears(skillSources);
  const topLanguages = getTopLanguagesLastFiveYears(skillSources);
  const topFrameworks = getTopFrameworksLastFiveYears(skillSources);
  const topAISkills = getTopAISkillsLastFiveYears(skillSources);

  const aboutEntry = filteredEntries.find((entry) => entry.type === "about") ?? null;
  const workEntries = filteredEntries.filter((entry) => entry.type === "work");
  const honorEntries = filteredEntries.filter((entry) => entry.type === "honor");
  const licenseEntries = filteredEntries.filter((entry) => entry.type === "certification");
  const languageEntries = filteredEntries.filter((entry) => entry.type === "language");
  const educationEntries = filteredEntries.filter((entry) => entry.type === "education");

  return (
    <main className="flex min-h-screen flex-col bg-gray-900 p-4 pb-20 text-green-400 wrap-break-word sm:p-8 md:p-12 lg:ml-80 lg:p-16 lg:pb-0">
      <Navigation />
      <div className="mx-auto w-full max-w-4xl flex-grow">
        <h1 className="mb-4 text-center text-2xl font-bold text-yellow-400 sm:text-3xl md:text-4xl">
          Curriculum Vitae
        </h1>

        <div className="mb-8 flex justify-center">
          <a
            href="/wahidyankf-kresna-fridayoka-cv.pdf"
            download
            className="flex items-center bg-gray-800 px-4 py-2 text-sm text-green-400 transition-colors duration-200 hover:bg-gray-700 hover:text-white"
          >
            <Download className="mr-2 h-4 w-4 text-yellow-400" />
            Download CV (PDF)
          </a>
        </div>

        <SearchComponent
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          updateURL={updateURL}
          placeholder="Search CV entries..."
        />

        {filteredEntries.length > 0 ? (
          <>
            {aboutEntry !== null && (
              <div id="highlights">
                <CVSection
                  title="Highlights"
                  entries={[aboutEntry]}
                  icon={<User className="h-6 w-6" />}
                  searchTerm={searchTerm}
                  topAISkills={topAISkills}
                  topSkills={topSkills}
                  topLanguages={topLanguages}
                  topFrameworks={topFrameworks}
                  handleItemClick={handleItemClick}
                />
              </div>
            )}
            <div id="work">
              <WorkExperienceSection
                entries={workEntries}
                searchTerm={searchTerm}
                showRecentOnly={showRecentOnly}
                setShowRecentOnly={setShowRecentOnly}
                handleItemClick={handleItemClick}
              />
            </div>
            <div id="honors">
              <CVSection
                title="Honors & Awards"
                entries={honorEntries}
                icon={<Award className="h-6 w-6" />}
                searchTerm={searchTerm}
                handleItemClick={handleItemClick}
              />
            </div>
            <div id="licenses">
              <CVSection
                title="Licenses & Certifications"
                entries={licenseEntries}
                icon={<FileCheck className="h-6 w-6" />}
                searchTerm={searchTerm}
                handleItemClick={handleItemClick}
              />
            </div>
            {languageEntries.length > 0 && (
              <div id="languages">
                <CVSection
                  title="Languages"
                  entries={languageEntries}
                  icon={<Languages className="h-6 w-6" />}
                  searchTerm={searchTerm}
                  handleItemClick={handleItemClick}
                />
              </div>
            )}
            <div id="education">
              <CVSection
                title="Education"
                entries={educationEntries}
                icon={<GraduationCap className="h-6 w-6" />}
                searchTerm={searchTerm}
                handleItemClick={handleItemClick}
              />
            </div>
          </>
        ) : (
          <p className="text-center text-yellow-400">No CV entries found matching your search.</p>
        )}
      </div>
    </main>
  );
}
