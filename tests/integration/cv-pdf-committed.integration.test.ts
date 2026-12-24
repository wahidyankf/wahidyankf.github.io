import { present } from "@/test/narrow";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";

import { cvData } from "@/features/cv/core/data";

const COMMITTED_PDF = fileURLToPath(new URL("../../public/wahidyankf-kresna-fridayoka-cv.pdf", import.meta.url));

/**
 * Reads the text PDFKit wrote into a PDF. Each content stream is Flate-compressed, and each text run is a hex string
 * inside a TJ array, so decoding the runs of one array in order reproduces that line of text.
 *
 * @param {string} source - The PDF bytes, read as Latin-1 so that each byte is one character.
 * @returns {string} The text of the PDF, one line per text array.
 */
function extractPdfText(source: string): string {
  let text = "";
  for (const match of source.matchAll(/stream\r?\n/gu)) {
    const start = match.index + match[0].length;
    const end = source.indexOf("endstream", start);
    let content: string;
    try {
      content = inflateSync(Buffer.from(source.slice(start, end), "latin1")).toString("latin1");
    } catch {
      continue;
    }
    for (const array of content.matchAll(/\[(?<runs>[^\]]*)\]\s*TJ/gu)) {
      for (const run of (array.groups?.runs ?? "").matchAll(/<(?<hex>[0-9a-fA-F]*)>/gu)) {
        text += Buffer.from(run.groups?.hex ?? "", "hex").toString("latin1");
      }
      text += "\n";
    }
  }
  return text;
}

describe("the committed public CV PDF", () => {
  it("carries the first work entry of the CV record, so the public download matches the site", () => {
    const firstWork = present(
      cvData.find((entry) => entry.type === "work"),
      "the CV record has no work entry to check the PDF against",
    );

    const text = extractPdfText(readFileSync(COMMITTED_PDF).toString("latin1"));

    expect(text, `committed PDF text lacks the organization "${firstWork.organization}"`).toContain(
      firstWork.organization,
    );
    expect(text, `committed PDF text lacks the title "${firstWork.title}"`).toContain(firstWork.title);
  });
});
