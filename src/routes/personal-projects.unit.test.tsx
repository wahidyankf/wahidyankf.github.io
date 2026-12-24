import { present } from "@/test/narrow";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { PersonalProjectsContent } from "@/features/personal-projects/shell/personal-projects-content";

// Mock declarations
const mockPush = vi.fn<(path: string) => void>();

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<Readonly<Record<string, unknown>>>();
  return {
    ...actual,
    useRouter: () => ({ history: { push: mockPush, replace: vi.fn<(path: string) => void>() } }),
  };
});

vi.mock("@/features/app-shell/shell/navigation", () => ({
  Navigation: () => <div data-testid="navigation">Navigation</div>,
}));

vi.mock("@/features/ui/shell", () => ({
  HighlightText: ({ text }: Readonly<{ text: string }>) => <span>{text}</span>,
  SearchComponent: ({
    searchTerm,
    setSearchTerm,
    updateURL,
    placeholder,
  }: Readonly<{
    searchTerm: string;
    setSearchTerm: (term: string) => void;
    updateURL: (term: string) => void;
    placeholder: string;
  }>) => (
    <input
      data-testid="search-component"
      value={searchTerm}
      onChange={(e) => {
        setSearchTerm(e.target.value);
        updateURL(e.target.value);
      }}
      placeholder={placeholder}
    />
  ),
}));

// Define a type for the project items
interface ProjectItem {
  readonly title: string;
  readonly description: string;
  readonly details: readonly string[];
  readonly links: Readonly<Record<string, string>>;
}

vi.mock("@/features/search/core/search", () => ({
  filterItems: vi.fn<(items: readonly ProjectItem[], searchTerm: string) => ProjectItem[]>(
    (items: readonly ProjectItem[], searchTerm: string) =>
      items.filter((item) => item.title.toLowerCase().includes(searchTerm.toLowerCase())),
  ),
}));

describe("Personal Projects component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.history.replaceState({}, "", "/personal-projects");
  });

  it("renders the main sections", () => {
    render(<PersonalProjectsContent />);
    expect(screen.getByText("Independent Projects")).toBeInTheDocument();
    expect(screen.getByTestId("search-component")).toBeInTheDocument();
    expect(screen.getByTestId("navigation")).toBeInTheDocument();
  });

  it("renders all projects initially", () => {
    render(<PersonalProjectsContent />);
    expect(screen.getByText("Open Sharia Enterprise (OSE)")).toBeInTheDocument();
    expect(screen.getByText("BeaverNest")).toBeInTheDocument();
    expect(screen.getByText("AyoKoding")).toBeInTheDocument();
    expect(screen.getByText("OrganicLever")).toBeInTheDocument();
  });

  it("initializes search from the URL", () => {
    globalThis.history.replaceState({}, "", "/personal-projects?search=AyoKoding");
    render(<PersonalProjectsContent />);
    expect(screen.getByTestId("search-component")).toHaveValue("AyoKoding");
    expect(screen.getByText("AyoKoding")).toBeInTheDocument();
    expect(screen.queryByText("OrganicLever")).not.toBeInTheDocument();
  });

  it("filters projects based on search term", async () => {
    render(<PersonalProjectsContent />);
    const searchInput = screen.getByTestId("search-component");
    fireEvent.change(searchInput, { target: { value: "AyoKoding" } });

    await waitFor(() => {
      expect(screen.getByText("AyoKoding")).toBeInTheDocument();
      expect(screen.queryByText("OrganicLever")).not.toBeInTheDocument();
    });
  });

  it("displays 'No projects found' message when no matches", async () => {
    render(<PersonalProjectsContent />);
    const searchInput = screen.getByTestId("search-component");
    fireEvent.change(searchInput, { target: { value: "NonexistentProject" } });

    await waitFor(() => {
      expect(screen.getByText("No projects found matching your search.")).toBeInTheDocument();
    });
  });

  it("updates URL when searching", async () => {
    render(<PersonalProjectsContent />);
    const searchInput = screen.getByTestId("search-component");
    fireEvent.change(searchInput, { target: { value: "AyoKoding" } });

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/personal-projects?search=AyoKoding");
    });
  });

  it("renders project links correctly", () => {
    render(<PersonalProjectsContent />);

    const repositoryLinks = screen.getAllByRole("link", {
      name: /Repository/iu,
    });
    expect(repositoryLinks[0]).toHaveAttribute("href", "https://github.com/wahidyankf/ose-public");
    expect(repositoryLinks[1]).toHaveAttribute("href", "https://github.com/wahidyankf/beaver-nest");
    expect(repositoryLinks[2]).toHaveAttribute("href", "https://github.com/organiclever/ayokoding");

    const websiteLinks = screen.getAllByRole("link", { name: /Website/iu });
    expect(websiteLinks[0]).toHaveAttribute("href", "https://oseplatform.com/");
    expect(websiteLinks[1]).toHaveAttribute("href", "https://ayokoding.com/");

    const youtubeLink = screen.getByRole("link", { name: /YouTube/iu });
    expect(youtubeLink).toHaveAttribute("href", "https://www.youtube.com/@AyoKoding");
  });
});

describe("Independent Projects page metadata", () => {
  it("titles the tab and describes the page for search results", async () => {
    const { Route } = await import("./personal-projects");
    const { routeMetadata } = await import("@/features/seo/core/seo");
    const headFn = present(Route.options.head, "the projects route declares no head");
    const head: unknown = await Reflect.apply(headFn, undefined, [{}]);
    expect(head).toEqual({
      meta: [
        { title: routeMetadata["/personal-projects"].title },
        { content: routeMetadata["/personal-projects"].description, name: "description" },
      ],
    });
  });
});
