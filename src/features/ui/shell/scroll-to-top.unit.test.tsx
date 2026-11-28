import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import ScrollToTop from "./scroll-to-top";

describe("ScrollToTop", () => {
  beforeEach(() => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders nothing when page is at the top", () => {
    const { queryByRole } = render(<ScrollToTop />);
    expect(queryByRole("button")).toBeNull();
  });

  it("renders button when page is scrolled down", () => {
    const { queryByRole } = render(<ScrollToTop />);

    vi.spyOn(window, "pageYOffset", "get").mockReturnValue(400);
    fireEvent.scroll(window);

    expect(queryByRole("button")).not.toBeNull();
  });

  it("scrolls to top when button is clicked", () => {
    const { getByRole } = render(<ScrollToTop />);

    vi.spyOn(window, "pageYOffset", "get").mockReturnValue(400);
    fireEvent.scroll(window);

    const button = getByRole("button");
    fireEvent.click(button);

    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      behavior: "smooth",
    });
  });

  it("has correct accessibility attributes", () => {
    const { getByRole } = render(<ScrollToTop />);

    vi.spyOn(window, "pageYOffset", "get").mockReturnValue(400);
    fireEvent.scroll(window);

    const button = getByRole("button");
    expect(button.getAttribute("aria-label")).toBe("Scroll to top");
  });

  it("respects custom threshold prop", () => {
    const { queryByRole } = render(<ScrollToTop threshold={500} />);

    vi.spyOn(window, "pageYOffset", "get").mockReturnValue(400);
    fireEvent.scroll(window);

    expect(queryByRole("button")).toBeNull();

    vi.spyOn(window, "pageYOffset", "get").mockReturnValue(600);
    fireEvent.scroll(window);

    expect(queryByRole("button")).not.toBeNull();
  });

  it("applies custom buttonClassName when provided", () => {
    const { getByRole } = render(<ScrollToTop buttonClassName="custom-btn" />);

    vi.spyOn(window, "pageYOffset", "get").mockReturnValue(400);
    fireEvent.scroll(window);

    const button = getByRole("button");
    expect(Array.from(button.classList)).toContain("custom-btn");
  });
});
