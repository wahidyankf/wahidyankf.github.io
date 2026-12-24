import type React from "react";

interface HighlightTextProps {
  text: string;
  searchTerm: string;
  highlightClassName?: string;
}

export const highlightText = (
  text: string,
  searchTerm: string,
  highlightClassName = "bg-yellow-300 text-gray-900",
): React.ReactNode => {
  if (!searchTerm) {
    return text;
  }
  // The term is matched literally, so a character with a regular-expression meaning is an ordinary character.
  const regex = new RegExp(`(${searchTerm.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`)})`, "giu");
  const parts = text.split(regex);
  // A highlight's key is its offset in the split output, not its array index. A repeated word is a legitimate
  // duplicate, and it starts at a different offset, so the offset is the identity.
  let offset = 0;
  return parts.map((part) => {
    const start = offset;
    offset += part.length;
    return regex.test(part) ? (
      <mark key={start} className={highlightClassName}>
        {part}
      </mark>
    ) : (
      part
    );
  });
};

export const HighlightText: React.FC<HighlightTextProps> = ({ text, searchTerm, highlightClassName }) => (
  <>{highlightText(text, searchTerm, highlightClassName)}</>
);
