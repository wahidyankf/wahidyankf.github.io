import { Briefcase, FolderOpen, Mail, Sparkles, Star, Code, Package } from "lucide-react";
import { Link, useRouter } from "@tanstack/react-router";
import {
  cvData,
  getTopSkillsLastFiveYears,
  getTopLanguagesLastFiveYears,
  getTopFrameworksLastFiveYears,
  getTopAISkillsLastFiveYears,
  formatDuration,
  contactLinkEntries,
} from "@/features/cv/core/data";
import { projects } from "@/features/personal-projects/core/projects";
import { Navigation } from "@/features/app-shell/shell/navigation";
import { useState, useEffect } from "react";
import type { ReactElement } from "react";
import { filterItems } from "@/features/search/core/search";
import { SearchComponent, HighlightText } from "@/features/ui/shell";
// Imported from the module rather than the `@/features/ui/shell` barrel: that
// barrel is wholly replaced by `vi.mock` in seven suites because the shell
// primitives behind it carry behaviour worth stubbing, and these two are inert
// SVG that every one of those mocks would then have to restate.
import { GithubIcon, LinkedinIcon } from "@/features/ui/shell/brand-icons";
import { parseMarkdownLinks } from "@/features/cv/shell/markdown";

export interface Portfolio {
  aboutMe: string[];
  links: Record<string, string>;
}

export interface FeaturedSkill {
  name: string;
  duration: number;
}

/**
 * Renders the landing page from the same CV record the CV page reads, reduced
 * to its highlights: the about entry, and the top skills, languages, and
 * frameworks of the last five years. Work entries and personal projects are
 * both fed into that reduction, so a skill used only on a side project still
 * reaches this page.
 *
 * @returns {ReactElement} The landing page.
 */
export function HomeContent(): ReactElement {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");

  const aboutMe = cvData.find((entry) => entry.type === "about");
  const skillSources = [...cvData.filter((entry) => entry.type === "work"), ...projects];
  const topSkills = getTopSkillsLastFiveYears(skillSources);
  const topLanguages = getTopLanguagesLastFiveYears(skillSources);
  const topFrameworks = getTopFrameworksLastFiveYears(skillSources);
  const topAISkills = getTopAISkillsLastFiveYears(skillSources);

  const filteredAISkills = filterItems(
    topAISkills.map((item) => ({
      duration: item.duration.toString(),
      name: item.name,
    })),
    searchTerm,
    ["name"],
  );
  const filteredSkills = filterItems(
    topSkills.map((item) => ({ duration: item.duration.toString(), name: item.name })),
    searchTerm,
    ["name"],
  );
  const filteredLanguages = filterItems(
    topLanguages.map((item) => ({
      duration: item.duration.toString(),
      name: item.name,
    })),
    searchTerm,
    ["name"],
  );
  const filteredFrameworks = filterItems(
    topFrameworks.map((item) => ({
      duration: item.duration.toString(),
      name: item.name,
    })),
    searchTerm,
    ["name"],
  );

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

  const updateURL = (term: string): void => {
    const newURL = term ? `/?search=${encodeURIComponent(term)}` : "/";
    router.history.push(newURL);
  };

  const filteredAboutMe = aboutMe
    ? {
        ...aboutMe,
        details:
          filterItems([{ details: aboutMe.details.join("\n") }], searchTerm, ["details"])[0]?.details.split("\n") ?? [],
      }
    : null;

  const handleItemClick = (item: string): void => {
    router.history.push(`/cv?search=${encodeURIComponent(item)}&scrollTop=true`);
  };

  return (
    <main className="flex min-h-screen flex-col bg-gray-900 p-4 pb-20 text-green-400 sm:p-8 md:p-12 lg:ml-80 lg:p-16 lg:pb-0">
      <Navigation />
      <div className="mx-auto w-full max-w-4xl grow">
        <h1 className="mb-8 text-center text-2xl font-bold text-yellow-400 sm:text-3xl md:text-4xl">
          Welcome to My Portfolio
        </h1>

        <SearchComponent
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          updateURL={updateURL}
          placeholder="Search skills, languages, or frameworks..."
        />

        {/* About Me section */}
        <section className="mb-8 border border-green-400 p-4">
          <h2 className="mb-4 text-xl text-yellow-400 sm:text-2xl md:text-3xl">About Me</h2>
          {filteredAboutMe !== null && filteredAboutMe.details.length > 0 ? (
            filteredAboutMe.details.map((detail: string) => (
              <p key={detail} className="mb-4 text-green-300">
                {parseMarkdownLinks(detail, searchTerm)}
              </p>
            ))
          ) : (
            <p className="text-center text-yellow-400">No matching content in the About Me section.</p>
          )}
        </section>

        {/* Skills & Expertise section */}
        <section className="mb-8 border border-green-400 p-4">
          <h2 className="mb-4 text-xl text-yellow-400 sm:text-2xl md:text-3xl">Skills & Expertise</h2>
          <div className="space-y-4">
            {/* Top AI-Related Skills */}
            {filteredAISkills.length > 0 && (
              <div>
                <h3 className="mb-2 text-lg font-semibold text-green-300">
                  Top AI-Related Skills Used in The Last 5 Years
                </h3>
                <div className="flex flex-wrap gap-2">
                  {filteredAISkills.map(({ name, duration }) => (
                    <button
                      type="button"
                      key={name}
                      onClick={() => {
                        handleItemClick(name);
                      }}
                      className="group flex items-center bg-gray-800 px-2 py-1 text-sm text-green-400 transition-colors duration-200 hover:bg-gray-700"
                    >
                      <Sparkles className="mr-2 h-4 w-4 text-yellow-400" />
                      <span className="mr-2 transition-colors duration-200 group-hover:text-white">
                        <HighlightText text={name} searchTerm={searchTerm} />
                      </span>
                      <span className="text-xs text-green-300 transition-colors duration-200 group-hover:text-white">
                        (total: {formatDuration(Number(duration))})
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {/* Top Skills */}
            <div>
              <h3 className="mb-2 text-lg font-semibold text-green-300">Top Skills Used in The Last 5 Years</h3>
              <div className="flex flex-wrap gap-2">
                {filteredSkills.map(({ name, duration }) => (
                  <button
                    type="button"
                    key={name}
                    onClick={() => {
                      handleItemClick(name);
                    }}
                    className="group flex items-center bg-gray-800 px-2 py-1 text-sm text-green-400 transition-colors duration-200 hover:bg-gray-700"
                  >
                    <Star className="mr-2 h-4 w-4 text-yellow-400" />
                    <span className="mr-2 transition-colors duration-200 group-hover:text-white">
                      <HighlightText text={name} searchTerm={searchTerm} />
                    </span>
                    <span className="text-xs text-green-300 transition-colors duration-200 group-hover:text-white">
                      (total: {formatDuration(Number(duration))})
                    </span>
                  </button>
                ))}
              </div>
            </div>
            {/* Top Programming Languages */}
            <div>
              <h3 className="mb-2 text-lg font-semibold text-green-300">
                Top Programming Languages Used in The Last 5 Years
              </h3>
              <div className="flex flex-wrap gap-2">
                {filteredLanguages.map(({ name }) => (
                  <button
                    type="button"
                    key={name}
                    onClick={() => {
                      handleItemClick(name);
                    }}
                    className="group flex items-center bg-gray-800 px-2 py-1 text-sm text-green-400 transition-colors duration-200 hover:bg-gray-700"
                  >
                    <Code className="mr-2 h-4 w-4 text-yellow-400" />
                    <span className="transition-colors duration-200 group-hover:text-white">
                      <HighlightText text={name} searchTerm={searchTerm} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
            {/* Top Frameworks & Libraries */}
            <div>
              <h3 className="mb-2 text-lg font-semibold text-green-300">
                Top Frameworks & Libraries Used in The Last 5 Years
              </h3>
              <div className="flex flex-wrap gap-2">
                {filteredFrameworks.map(({ name }) => (
                  <button
                    type="button"
                    key={name}
                    onClick={() => {
                      handleItemClick(name);
                    }}
                    className="group flex items-center bg-gray-800 px-2 py-1 text-sm text-green-400 transition-colors duration-200 hover:bg-gray-700"
                  >
                    <Package className="mr-2 h-4 w-4 text-yellow-400" />
                    <span className="transition-colors duration-200 group-hover:text-white">
                      <HighlightText text={name} searchTerm={searchTerm} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Quick Links section */}
        <section className="mb-8 border border-green-400 p-4">
          <h2 className="mb-4 text-xl text-yellow-400 sm:text-2xl md:text-3xl">Quick Links</h2>
          <div className="flex flex-wrap gap-4">
            <Link
              to="/cv"
              className="flex items-center text-yellow-400 transition-colors duration-200 hover:text-green-400"
            >
              <Briefcase className="mr-2 h-5 w-5" />
              View My CV
            </Link>
            <Link
              to="/personal-projects"
              className="flex items-center text-yellow-400 transition-colors duration-200 hover:text-green-400"
            >
              <FolderOpen className="mr-2 h-5 w-5" />
              Browse My Independent Projects
            </Link>
          </div>
        </section>

        {/* Connect With Me section */}
        <section className="mb-8 border border-green-400 p-4">
          <h2 className="mb-4 text-xl text-yellow-400 sm:text-2xl md:text-3xl">Connect With Me</h2>
          <div className="flex flex-wrap gap-4">
            {aboutMe?.links !== undefined &&
              contactLinkEntries(aboutMe.links).map(([key, value]) => (
                <a
                  key={key}
                  href={value}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center text-yellow-400 transition-colors duration-200 hover:text-green-400"
                >
                  {key === "github" && <GithubIcon className="mr-2 h-5 w-5" />}
                  {key === "linkedin" && <LinkedinIcon className="mr-2 h-5 w-5" />}
                  {key === "email" && <Mail className="mr-2 h-5 w-5" />}
                  {key.charAt(0).toUpperCase() + key.slice(1)}
                </a>
              ))}
          </div>
        </section>
      </div>
    </main>
  );
}
