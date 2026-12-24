import { describe, it, expect } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { routeTree } from "@/routeTree.gen";
import { NotFound, Route, rootHead } from "@/routes/__root";

// Named values that the checks below compare against.
const NUMBER_4 = 4;

// The value of one named field of a head entry, or undefined when the entry has no such string field.
function entryField(entry: unknown, field: string): string | undefined {
  if (typeof entry !== "object" || entry === null) {
    return undefined;
  }
  const value: unknown = Reflect.get(entry, field);
  return typeof value === "string" ? value : undefined;
}

// The value of each head entry that names a field and its content, keyed by that field's name.
function namedContent(meta: readonly unknown[]): Map<string, string> {
  const byName = new Map<string, string>();
  for (const entry of meta) {
    const name = entryField(entry, "name") ?? entryField(entry, "property");
    const content = entryField(entry, "content");
    if (name !== undefined && name !== "" && content !== undefined && content !== "") {
      byName.set(name, content);
    }
  }
  return byName;
}

describe("Root route head", () => {
  it("declares the shared head on the root route", () => {
    expect(Route.options.head).toBe(rootHead);
  });

  it("declares a favicon in both ICO and PNG form", async () => {
    const links = rootHead().links.filter((link) => entryField(link, "rel") === "icon");
    expect(links.map((link) => entryField(link, "href"))).toEqual(["/favicon.ico", "/favicon.png"]);
    expect(entryField(links[1], "type")).toBe("image/png");
  });

  it("declares an apple touch icon for the iOS home screen", async () => {
    const { links } = rootHead();
    const touch = links.find((link) => entryField(link, "rel") === "apple-touch-icon");
    expect(entryField(touch, "href")).toBe("/favicon.png");
  });

  it("describes the site for search results and link previews", async () => {
    const byName = namedContent(rootHead().meta);
    expect(byName.get("description")).toContain("engineering leader");
    expect(byName.get("og:title")).toContain("Engineering Leader");
    expect(byName.get("og:image")).toBe("https://wahidyankf.com/og-image.jpg");
    expect(byName.get("twitter:card")).toBe("summary_large_image");
  });

  it("declares the charset as utf-8, the value the site already serves", () => {
    const { meta } = rootHead();
    expect(meta.map((entry) => entryField(entry, "charSet")).filter((value) => value !== undefined)).toEqual(["utf-8"]);
  });

  it("carries no title of its own, because each page declares one", async () => {
    const { meta } = rootHead();
    expect(meta.filter((entry) => entryField(entry, "title") !== undefined)).toEqual([]);
  });
});

function scriptBody(entry: unknown): string | undefined {
  if (typeof entry !== "object" || entry === null) {
    return undefined;
  }
  return entryField(entry, "children");
}

describe("Root route head scripts", () => {
  it("loads the theme script and the analytics tags from the head, in that order", async () => {
    const { scripts } = rootHead();
    const [theme, gtagLoader, gtagConfig, gtm] = scripts;
    expect(scripts).toHaveLength(NUMBER_4);
    expect(scriptBody(theme)).toContain("light-theme");
    expect(gtagLoader).toMatchObject({
      async: true,
      src: "https://www.googletagmanager.com/gtag/js?id=G-0F62KPYGM3",
    });
    expect(scriptBody(gtagConfig)).toContain("gtag('config', 'G-0F62KPYGM3')");
    expect(scriptBody(gtm)).toContain("GTM-THSDKWSZ");
  });
});

describe("Root route document", () => {
  it("frames every page with the theme toggle and the page content", async () => {
    const router = createRouter({
      history: createMemoryHistory({ initialEntries: ["/"] }),
      routeTree,
    });
    await router.load();
    render(<RouterProvider router={router} />);

    await waitFor(() => {
      expect(screen.getByText("Welcome to My Portfolio")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /theme/iu })).toBeInTheDocument();
  });
});

describe("NotFound", () => {
  it("names itself so the tab never carries another page's title", () => {
    render(<NotFound />);
    expect(document.title).toBe("Page not found | Wahidyan Kresna Fridayoka");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("404: This page could not be found.");
  });
});
