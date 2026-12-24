import { present } from "@/test/narrow";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { HomeContent } from "@/features/home/shell/home-content";
import { filterItems } from "@/features/search/core/search";

// Named values that the checks below compare against.
const NUMBER_2 = 2;

// Mock the router module. The real `Link` needs a router context.
const mockPush = vi.fn<(path: string) => void>();
vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<Readonly<Record<string, unknown>>>();
  return {
    ...actual,
    Link: ({ to, children, className }: Readonly<{ to: string; children: string; className?: string }>) => (
      <a href={to} className={className}>
        {children}
      </a>
    ),
    useLocation: () => ({ pathname: "/" }),
    useRouter: () => ({ history: { push: mockPush, replace: vi.fn<(path: string) => void>() } }),
  };
});

// Mock the components imported from other files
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

// Mock the filterItems function
vi.mock("@/features/search/core/search", () => ({
  filterItems: vi.fn<(items: readonly unknown[]) => readonly unknown[]>((items: readonly unknown[]) => items),
}));

// Mock the data and utility functions
vi.mock("@/features/cv/core/data", () => ({
  contactLinkEntries: (links: Readonly<Record<string, string>>): [string, string][] => Object.entries(links),
  cvData: [
    {
      details: ["Test about me"],
      links: {
        email: "test@example.com",
        github: "https://github.com",
        linkedin: "https://linkedin.com",
      },
      type: "about",
    },
  ],
  formatDuration: (duration: number) => `${duration} months`,
  getTopAISkillsLastFiveYears: () => [{ duration: 10, name: "AI-Agent Orchestration" }],
  getTopFrameworksLastFiveYears: () => [
    { duration: 60, name: "React" },
    { duration: 45, name: "Next.js" },
  ],
  getTopLanguagesLastFiveYears: () => [
    { duration: 60, name: "JavaScript" },
    { duration: 50, name: "TypeScript" },
  ],
  getTopSkillsLastFiveYears: () => [
    { duration: 60, name: "Software Engineering" },
    { duration: 55, name: "Web Development" },
    { duration: 50, name: "React" },
  ],
}));

describe("Home component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.history.replaceState({}, "", "/");
  });

  it("renders the main sections", () => {
    render(<HomeContent />);
    expect(screen.getByText("Welcome to My Portfolio")).toBeInTheDocument();
    expect(screen.getByText("About Me")).toBeInTheDocument();
    expect(screen.getByText("Skills & Expertise")).toBeInTheDocument();
    expect(screen.getByText("Quick Links")).toBeInTheDocument();
    expect(screen.getByText("Connect With Me")).toBeInTheDocument();
  });

  it("renders the Navigation component", () => {
    render(<HomeContent />);
    expect(screen.getByTestId("navigation")).toBeInTheDocument();
  });

  it("renders the SearchComponent", () => {
    render(<HomeContent />);
    expect(screen.getByTestId("search-component")).toBeInTheDocument();
  });

  it("initializes search from the URL", () => {
    globalThis.history.replaceState({}, "", "/?search=React");
    render(<HomeContent />);
    expect(screen.getByTestId("search-component")).toHaveValue("React");
  });

  it("renders the about me section", () => {
    render(<HomeContent />);
    expect(screen.getByText("Test about me")).toBeInTheDocument();
  });

  it("renders skills, languages, and frameworks", () => {
    render(<HomeContent />);
    expect(screen.getByText("Software Engineering")).toBeInTheDocument();
    expect(screen.getByText("JavaScript")).toBeInTheDocument();
    expect(screen.getAllByText("React")).toHaveLength(NUMBER_2);
  });

  it("renders quick links", () => {
    render(<HomeContent />);
    expect(screen.getByText("View My CV")).toBeInTheDocument();
    expect(screen.getByText("Browse My Independent Projects")).toBeInTheDocument();
  });

  it("renders connect with me links", () => {
    render(<HomeContent />);
    expect(screen.getByText("Github")).toBeInTheDocument();
    expect(screen.getByText("Linkedin")).toBeInTheDocument();
    expect(screen.getByText("Email")).toBeInTheDocument();
  });

  it("updates search term when typing in the search component", () => {
    render(<HomeContent />);
    const searchInput = screen.getByTestId("search-component");
    fireEvent.change(searchInput, { target: { value: "React" } });
    expect(searchInput).toHaveValue("React");
  });

  it("filters content based on search term", () => {
    render(<HomeContent />);
    const searchInput = screen.getByTestId("search-component");
    fireEvent.change(searchInput, { target: { value: "React" } });

    expect(filterItems).toHaveBeenCalledWith(expect.any(Array), "React", expect.any(Array));
  });

  it("handles item click and navigates to CV page", () => {
    render(<HomeContent />);
    const skillButtons = screen.getAllByText("React");
    fireEvent.click(present(skillButtons.at(0), "the page renders a React skill button"));
    expect(mockPush).toHaveBeenCalledWith("/cv?search=React&scrollTop=true");
  });

  it("handles language button click and navigates to CV page", () => {
    render(<HomeContent />);
    const languageButton = screen.getByText("JavaScript");
    fireEvent.click(languageButton);
    expect(mockPush).toHaveBeenCalledWith("/cv?search=JavaScript&scrollTop=true");
  });

  it("handles framework button click and navigates to CV page", () => {
    render(<HomeContent />);
    const frameworkButton = screen.getByText("Next.js");
    fireEvent.click(frameworkButton);
    expect(mockPush).toHaveBeenCalledWith("/cv?search=Next.js&scrollTop=true");
  });

  it("updates URL when typing in search", () => {
    render(<HomeContent />);
    const searchInput = screen.getByTestId("search-component");
    fireEvent.change(searchInput, { target: { value: "TypeScript" } });
    expect(mockPush).toHaveBeenCalledWith("/?search=TypeScript");
  });

  it("handles TypeScript skill pill click navigates with scrollTop", () => {
    render(<HomeContent />);
    const languageButton = screen.getByText("TypeScript");
    fireEvent.click(languageButton);
    expect(mockPush).toHaveBeenCalledWith("/cv?search=TypeScript&scrollTop=true");
  });
});

describe("Home page metadata", () => {
  it("names the site, because the root route no longer carries a title", async () => {
    const { routeMetadata } = await import("@/features/seo/core/seo");
    expect(routeMetadata["/"].title).toBe(
      "Wahidyan Kresna Fridayoka | Engineering Leader — Digital Banking, Fintech & RegTech",
    );
  });
});
