import { present } from "@/test/narrow";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { routeMetadata } from "@/features/seo/core/seo";
import { notFoundHead, Route } from "./404";

describe("not-found fallback route", () => {
  it("renders the shared not-found content", () => {
    const Component = present(Route.options.component, "Route /404 exports no component.");
    render(<Component />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("404: This page could not be found.");
  });

  it("declares the fallback head on the fallback route", () => {
    expect(Route.options.head).toBe(notFoundHead);
  });

  it("titles the fallback document so the tab never carries another page's title", () => {
    expect(notFoundHead().meta).toEqual([{ title: routeMetadata.notFound.title }]);
  });
});
