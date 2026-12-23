import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { CvContent } from "@/features/cv/shell/cv-content";

// Named values that the checks below compare against.
const NUMBER_12 = 12;

// Mock declarations
const mockPush = vi.fn<(path: string) => void>();
const mockReplace = vi.fn<(path: string) => void>();

// Add this mock for window.scrollTo
vi.stubGlobal("scrollTo", vi.fn());

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<Readonly<Record<string, unknown>>>();
  return {
    ...actual,
    useRouter: () => ({ history: { push: mockPush, replace: mockReplace } }),
  };
});

vi.mock("@/features/app-shell/shell/navigation", () => ({
  Navigation: () => <div data-testid="navigation">Navigation</div>,
}));

vi.mock("@/features/ui/shell", () => ({
  SearchComponent: ({
    searchTerm,
    setSearchTerm,
    placeholder,
  }: {
    searchTerm: string;
    setSearchTerm: (term: string) => void;
    placeholder: string;
  }) => (
    <input
      data-testid="search-component"
      value={searchTerm}
      onChange={(e) => {
        setSearchTerm(e.target.value);
      }}
      placeholder={placeholder}
    />
  ),
  HighlightText: ({ text }: Readonly<{ text: string }>) => <span>{text}</span>,
}));

vi.mock("@/features/cv/core/data", () => ({
  cvData: [
    {
      type: "about",
      title: "About Me",
      details: ["Test about me"],
      links: {
        github: "https://github.com",
        linkedin: "https://linkedin.com",
        email: "test@example.com",
      },
    },
    {
      type: "work",
      title: "Software Engineer",
      organization: "Tech Company",
      period: "Jan 2020 - Present",
      details: ["Worked on various projects"],
      skills: ["React", "TypeScript"],
      programmingLanguages: ["JavaScript"],
      frameworks: ["Next.js"],
    },
    {
      type: "education",
      title: "Bachelor of Science in Computer Science",
      organization: "University of Example",
      period: "2015 - 2019",
      details: ["Graduated with honors"],
    },
  ],
  getTopSkillsLastFiveYears: () => [{ name: "React", duration: 60 }],
  getTopLanguagesLastFiveYears: () => [{ name: "JavaScript", duration: 60 }],
  getTopFrameworksLastFiveYears: () => [{ name: "Next.js", duration: 60 }],
  getTopAISkillsLastFiveYears: () => [{ name: "AI-Agent Orchestration", duration: 10 }],
  formatDuration: (duration: number) => `${duration} months`,
  parseDate: vi.fn((dateStr: string) => new Date(dateStr)),
  calculateDuration: vi.fn(() => NUMBER_12),
  calculateTotalDuration: vi.fn(() => NUMBER_12),
}));

describe("CV component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(window.scrollTo).mockReset();
    globalThis.history.replaceState({}, "", "/cv");
  });

  it("renders the main sections", () => {
    render(<CvContent />);
    expect(screen.getByText("Curriculum Vitae")).toBeInTheDocument();
    expect(screen.getByText("Highlights")).toBeInTheDocument();
  });

  it("renders the Navigation component", () => {
    render(<CvContent />);
    expect(screen.getByTestId("navigation")).toBeInTheDocument();
  });

  it("renders the SearchComponent", () => {
    render(<CvContent />);
    expect(screen.getByTestId("search-component")).toBeInTheDocument();
  });

  it("renders a Download CV (PDF) link pointing at the generated PDF", () => {
    render(<CvContent />);
    const downloadLink = screen.getByRole("link", {
      name: /Download CV \(PDF\)/u,
    });
    expect(downloadLink).toHaveAttribute("href", "/wahidyankf-kresna-fridayoka-cv.pdf");
    expect(downloadLink).toHaveAttribute("download");
  });

  it("prefills and filters from a shared search URL", () => {
    globalThis.history.replaceState({}, "", "/cv?search=Software");
    render(<CvContent />);

    expect(screen.getByTestId("search-component")).toHaveValue("Software");
    expect(screen.getByText("Software Engineer")).toBeInTheDocument();
    expect(screen.queryByText("Bachelor of Science in Computer Science")).not.toBeInTheDocument();
  });

  it("renders the about section", () => {
    render(<CvContent />);
    expect(screen.getByText("About Me")).toBeInTheDocument();
    expect(screen.getByText(/Test about me/u)).toBeInTheDocument();
  });

  it("renders work experience", () => {
    render(<CvContent />);
    expect(screen.getByText("Work Experience")).toBeInTheDocument();
    const softwareElements = screen.getAllByText(/Software/u);
    expect(softwareElements.length).toBeGreaterThan(0);

    const workExperienceSection = screen.getByText("Work Experience").closest("div");
    expect(workExperienceSection).toBeInTheDocument();
    expect(workExperienceSection?.textContent).toMatch(/\w+/u);
  });

  it("renders skills, languages, and frameworks", () => {
    render(<CvContent />);
    expect(screen.getByText("Top Skills Used in The Last 5 Years")).toBeInTheDocument();
    const reactElements = screen.getAllByText(/React/u);
    expect(reactElements.length).toBeGreaterThan(0);
  });

  it("updates search term when typing in the search component", () => {
    render(<CvContent />);
    const searchInput = screen.getByTestId("search-component") as HTMLInputElement;
    fireEvent.change(searchInput, { target: { value: "React" } });
    expect(searchInput.value).toBe("React");
  });

  it("filters content based on search term", async () => {
    render(<CvContent />);
    const searchInput = screen.getByTestId("search-component");
    fireEvent.change(searchInput, { target: { value: "Software" } });
    await waitFor(() => {
      expect(screen.getAllByText(/Software/u).length).toBeGreaterThan(0);
    });
  });

  it("handles item click and updates search", () => {
    render(<CvContent />);
    const skillButtons = screen.getAllByText("React");
    fireEvent.click(skillButtons.at(0) ?? document.body);
    expect(mockPush).toHaveBeenCalled();
    expect(String(mockPush.mock.calls[0]?.[0])).toMatch(/^\/cv\?search=React/u);
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it("renders education entries with organization", () => {
    render(<CvContent />);

    expect(screen.getByText("Education")).toBeInTheDocument();
    expect(screen.getByText("Bachelor of Science in Computer Science")).toBeInTheDocument();
    expect(screen.getByText("University of Example")).toBeInTheDocument();
    expect(screen.getByText("2015 - 2019")).toBeInTheDocument();
    expect(screen.getByText("Graduated with honors")).toBeInTheDocument();
  });

  it("scrolls to top when scrollTop prop is true", () => {
    globalThis.history.replaceState({}, "", "/cv?scrollTop=true");
    render(<CvContent />);
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it("cleans the scrollTop query with a relative history target", () => {
    globalThis.history.replaceState({}, "", "/cv?search=TypeScript&scrollTop=true");
    render(<CvContent />);
    // An absolute URL here would navigate the router away from the page
    // instead of replacing the query on it.
    expect(mockReplace).toHaveBeenCalledWith("/cv?search=TypeScript");
  });
});

describe("CV page metadata", () => {
  it("titles the tab and describes the page for search results", async () => {
    const { Route } = await import("./cv");
    const { routeMetadata } = await import("@/features/seo/core/seo");
    const { head: headFn } = Route.options;
    if (headFn === undefined) {
      throw new Error("the CV route declares no head");
    }
    const head: unknown = await Reflect.apply(headFn, undefined, [{}]);
    expect(head).toEqual({
      meta: [{ title: routeMetadata["/cv"].title }, { name: "description", content: routeMetadata["/cv"].description }],
    });
  });
});
