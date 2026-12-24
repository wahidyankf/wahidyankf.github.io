import type React from "react";
import { HighlightText } from "@/features/ui/shell";

// The split returns each text, then a link's text and its URL, so the parts repeat in threes.
const PART_STRIDE = 3;

export const parseMarkdownLinks = (text: string, searchTerm: string): React.ReactNode => {
  const linkRegex = /\[(?<text>[^\]]+)\]\((?<url>[^)]+)\)/gu;
  const parts = text.split(linkRegex);
  // A key is each part's offset in the split output, not its array index. Every link has non-empty text and URL, so
  // no two plain-text parts, and no two link texts, start at the same offset.
  let offset = 0;

  return parts.map((part, index) => {
    const start = offset;
    offset += part.length;
    if (index % PART_STRIDE === 1) {
      // This is the link text
      const linkText = part;
      const linkUrl = parts[index + 1];
      return (
        <a
          key={`link-${start}`}
          href={linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          // Changed from about-me-link to content-link
          className="content-link"
        >
          <HighlightText text={linkText} searchTerm={searchTerm} />
        </a>
      );
    } else if (index % PART_STRIDE === 0) {
      // This is regular text
      return <HighlightText key={`text-${start}`} text={part} searchTerm={searchTerm} />;
    }
    return null;
  });
};
