"use client";

import { useState, useEffect } from "react";
import type { ReactElement } from "react";
import { ChevronUp } from "lucide-react";

const scrollToTop = (): void => {
  window.scrollTo({
    behavior: "smooth",
    top: 0,
  });
};

// The scroll distance, in pixels, after which the button appears, and the icon size.
const DEFAULT_THRESHOLD = 300;
const ICON_SIZE = 24;

interface ScrollToTopProps {
  readonly threshold?: number;
  readonly className?: string;
  readonly buttonClassName?: string;
}

export const ScrollToTop = ({
  threshold = DEFAULT_THRESHOLD,
  className,
  buttonClassName = "fixed right-4 bottom-20 z-50 rounded-full bg-yellow-400 p-2 text-gray-900 shadow-lg transition-colors duration-300 hover:bg-yellow-300",
}: ScrollToTopProps): ReactElement | null => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const toggleVisibility = (): void => {
      setIsVisible(window.pageYOffset > threshold);
    };

    window.addEventListener("scroll", toggleVisibility);

    return () => {
      window.removeEventListener("scroll", toggleVisibility);
    };
  }, [threshold]);

  const button = isVisible ? (
    <button type="button" onClick={scrollToTop} className={buttonClassName} aria-label="Scroll to top">
      <ChevronUp size={ICON_SIZE} />
    </button>
  ) : null;

  return className !== undefined && className !== "" ? <div className={className}>{button}</div> : button;
};
