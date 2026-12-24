import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { cvData } from "@/features/cv/core/data";
import { buildCvPdfDocument } from "@/features/cv/core/pdf";
import { renderCvPdf } from "@/features/cv/shell/pdf";

/**
 * Renders the CV and pipes it into the stream `createStream` opens at `outputPath`, then reports where it wrote it.
 *
 * @param {string} outputPath - Where the PDF is written.
 * @param {(path: string) => NodeJS.WritableStream} createStream - Opens the stream for the output path.
 * @param {(line: string) => void} log - Receives the line that names the written file.
 */
export function generateCvPdf(
  outputPath: string,
  createStream: (path: string) => NodeJS.WritableStream,
  log: (line: string) => void,
): void {
  const document = buildCvPdfDocument(cvData);
  const pdf = renderCvPdf(document);
  pdf.pipe(createStream(outputPath));

  // This is a build script invoked by `generate:cv-pdf`. Stdout is how it tells
  // the operator which file it wrote, so silencing it would make a successful
  // run indistinguishable from one that produced nothing.
  log(`Generated CV PDF at ${outputPath}`);
}

// The script runs only when this file is the entry point, so a test can import the module without writing the CV.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  generateCvPdf(
    fileURLToPath(new URL("../public/wahidyankf-kresna-fridayoka-cv.pdf", import.meta.url)),
    fs.createWriteStream,
    console.log,
  );
}
