import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { ScrollToTop } from "./scroll-to-top";

// Named values that the checks below compare against.
const NUMBER_400 = 400;
const NUMBER_600 = 600;

describe("ScrollToTop", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "scrollTo").mockImplementation((): void => {
      // The page does not scroll in the test environment, so the mocked scroll has nothing to do.
    });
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

    vi.spyOn(globalThis, "pageYOffset", "get").mockReturnValue(NUMBER_400);
    fireEvent.scroll(globalThis.window);

    expect(queryByRole("button")).not.toBeNull();
  });

  it("scrolls to top when button is clicked", () => {
    const { getByRole } = render(<ScrollToTop />);

    vi.spyOn(globalThis, "pageYOffset", "get").mockReturnValue(NUMBER_400);
    fireEvent.scroll(globalThis.window);

    const button = getByRole("button");
    fireEvent.click(button);

    expect(window.scrollTo).toHaveBeenCalledWith({
      behavior: "smooth",
      top: 0,
    });
  });

  it("has correct accessibility attributes", () => {
    const { getByRole } = render(<ScrollToTop />);

    vi.spyOn(globalThis, "pageYOffset", "get").mockReturnValue(NUMBER_400);
    fireEvent.scroll(globalThis.window);

    const button = getByRole("button");
    expect(button.getAttribute("aria-label")).toBe("Scroll to top");
  });

  it("respects custom threshold prop", () => {
    const { queryByRole } = render(<ScrollToTop threshold={500} />);

    vi.spyOn(globalThis, "pageYOffset", "get").mockReturnValue(NUMBER_400);
    fireEvent.scroll(globalThis.window);

    expect(queryByRole("button")).toBeNull();

    vi.spyOn(globalThis, "pageYOffset", "get").mockReturnValue(NUMBER_600);
    fireEvent.scroll(globalThis.window);

    expect(queryByRole("button")).not.toBeNull();
  });

  it("applies custom buttonClassName when provided", () => {
    const { getByRole } = render(<ScrollToTop buttonClassName="custom-btn" />);

    vi.spyOn(globalThis, "pageYOffset", "get").mockReturnValue(NUMBER_400);
    fireEvent.scroll(globalThis.window);

    const button = getByRole("button");
    expect([...button.classList]).toContain("custom-btn");
  });
});
