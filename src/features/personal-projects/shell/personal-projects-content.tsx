import { Navigation } from "@/features/app-shell/shell/navigation";
import { orderedEntries } from "@/features/app-shell/core/record-entries";
import { PROJECT_LINK_ORDER, projects, filterProjects } from "@/features/personal-projects/core/projects";
import { calculateDuration, formatDuration } from "@/features/cv/core/data";
import { Code, Globe, Package, Sparkles, Star } from "lucide-react";
import type { ReactElement } from "react";
import { useState, useEffect } from "react";
import { useRouter } from "@tanstack/react-router";
import { SearchComponent, HighlightText } from "@/features/ui/shell";
import { GithubIcon, YoutubeIcon } from "@/features/ui/shell/brand-icons";

const LinkIcon = ({ type }: { readonly type: string }): ReactElement => {
  switch (type.toLowerCase()) {
    case "repository": {
      return <GithubIcon className="mr-1 inline-block h-4 w-4" />;
    }
    case "youtube": {
      return <YoutubeIcon className="mr-1 inline-block h-4 w-4" />;
    }
    default: {
      return <Globe className="mr-1 inline-block h-4 w-4" />;
    }
  }
};

/**
 * Renders the searchable project list itself, without any page chrome around
 * it. The exported wrapper below supplies the navigation and layout, which
 * keeps the search and filter behaviour in a component that depends on
 * neither.
 *
 * @returns {ReactElement} The project list.
 */
function ProjectsContent(): ReactElement {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");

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
    const newURL = term ? `/personal-projects?search=${encodeURIComponent(term)}` : "/personal-projects";
    router.history.push(newURL);
  };

  const handleSkillClick = (skill: string): void => {
    setSearchTerm(skill);
    updateURL(skill);
  };

  const filteredProjects = filterProjects(projects, searchTerm);

  return (
    <div className="mx-auto w-full max-w-4xl flex-grow">
      <h1 className="mb-8 text-center text-2xl font-bold text-yellow-400 sm:text-3xl md:text-4xl">
        Independent Projects
      </h1>

      <SearchComponent
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        updateURL={updateURL}
        placeholder="Search projects..."
      />

      {filteredProjects.length > 0 ? (
        filteredProjects.map((project, index) => (
          // The `id` is positional and the `key` is not, deliberately. The
          // behaviour corpus addresses cards as `project-0`, `project-1`, and so
          // on, so the id has to track position in the filtered list. React's
          // key must not, because reusing a position as identity makes it
          // reuse the wrong card's state when a search filters the list.
          <div id={`project-${index}`} key={project.title} className="mb-8 border border-green-400 p-4">
            <h2 className="mb-2 text-xl text-yellow-400 sm:text-2xl md:text-3xl">
              <HighlightText text={project.title} searchTerm={searchTerm} />
            </h2>
            <p className="mb-2 text-green-300">
              <HighlightText text={project.period} searchTerm={searchTerm} />
              <span className="ml-2 text-yellow-400">
                (
                <HighlightText text={formatDuration(calculateDuration(project.period))} searchTerm={searchTerm} />)
              </span>
            </p>
            <p className="mb-2 text-green-300">
              <HighlightText text={project.description} searchTerm={searchTerm} />
            </p>
            <ul className="mb-2 list-inside list-disc text-green-200">
              {project.details.map((detail: string) => (
                <li key={detail} className="mb-1">
                  <HighlightText text={detail} searchTerm={searchTerm} />
                </li>
              ))}
            </ul>
            {(() => {
              const tags = [
                ...project.aiSkills.map((name) => ({ icon: Sparkles, name })),
                ...project.skills.map((name) => ({ icon: Star, name })),
                ...project.programmingLanguages.map((name) => ({
                  icon: Code,
                  name,
                })),
                ...project.frameworks.map((name) => ({ icon: Package, name })),
              ];
              return (
                tags.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-2">
                    {tags.map(({ name, icon: Icon }) => (
                      <button
                        type="button"
                        key={name}
                        onClick={() => {
                          handleSkillClick(name);
                        }}
                        className="group flex items-center bg-gray-800 px-2 py-1 text-sm text-green-400 transition-colors duration-200 hover:bg-gray-700"
                      >
                        <Icon className="mr-2 h-4 w-4 text-yellow-400" />
                        <span className="transition-colors duration-200 group-hover:text-white">
                          <HighlightText text={name} searchTerm={searchTerm} />
                        </span>
                      </button>
                    ))}
                  </div>
                )
              );
            })()}
            <div className="mt-4">
              {orderedEntries(project.links, PROJECT_LINK_ORDER).map(([key, value]) => (
                <a
                  key={key}
                  href={value}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mr-4 inline-flex items-center text-yellow-400 underline decoration-yellow-400 transition-all duration-200 hover:text-green-400 hover:decoration-green-400"
                >
                  <LinkIcon type={key} />
                  <HighlightText text={key.charAt(0).toUpperCase() + key.slice(1)} searchTerm={searchTerm} />
                </a>
              ))}
            </div>
          </div>
        ))
      ) : (
        <p className="text-center text-yellow-400">No projects found matching your search.</p>
      )}
    </div>
  );
}

/**
 * Renders the personal projects page: the navigation, the page frame, and the
 * project list inside it. This is the component the route imports; the list
 * itself is `ProjectsContent` above.
 *
 * @returns {ReactElement} The personal projects page.
 */
export function PersonalProjectsContent(): ReactElement {
  return (
    <main className="flex min-h-screen flex-col bg-gray-900 p-4 pb-20 text-green-400 sm:p-8 md:p-12 lg:ml-80 lg:p-16 lg:pb-0">
      <Navigation />
      <div className="mx-auto w-full max-w-4xl flex-grow">
        <ProjectsContent />
      </div>
    </main>
  );
}
