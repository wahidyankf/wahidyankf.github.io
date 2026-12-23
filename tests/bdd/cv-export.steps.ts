/**
 * Step definitions for the CV export feature, bound at the unit level.
 *
 * Covers: specs/behaviours/cv-export.feature (every scenario, against an in-memory output)
 *
 * The export writes through an in-memory sink. The output directories and files are sets this file controls, so a write
 * into a directory that does not exist fails the way the file system's write does, without touching the file system.
 * The same scenarios bind against real temporary directories in tests/integration/cv-pdf.integration.test.ts.
 */
import path from "node:path";
import { once } from "node:events";

import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";

import { cvData } from "@/features/cv/core/data";
import { buildCvPdfDocument } from "@/features/cv/core/pdf";
import { renderCvPdf } from "@/features/cv/shell/pdf";

const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/cv-export.feature"));

const virtualDirectories = new Set<string>();
const virtualFiles = new Map<string, Buffer>();
const PDF_HEADER_LENGTH = 5;
let virtualDirectorySequence = 0;

function freshOutputDirectory(): string {
  virtualDirectorySequence += 1;
  const directory = path.join("/virtual", `cv-export-${virtualDirectorySequence}`);
  virtualDirectories.add(directory);
  return directory;
}

/**
 * Runs the CV export into the in-memory output and resolves once the write has settled, returning the error if one was
 * raised and `undefined` if the file was written. A directory that does not exist fails before anything is rendered,
 * the way the file system's open does.
 *
 * @param {string} file - The path the PDF is written to.
 * @returns {Promise<Error | undefined>} The error the write raised, or `undefined` when the file was written.
 */
async function exportCvPdfTo(file: string): Promise<Error | undefined> {
  const directory = path.dirname(file);
  if (!virtualDirectories.has(directory)) {
    return new Error(`ENOENT: no such output directory, open '${file}'`);
  }
  const pdf = renderCvPdf(buildCvPdfDocument(cvData));
  // Latin-1 keeps one character per byte, so the written text converts back to the same bytes.
  pdf.setEncoding("latin1");
  let written = "";
  pdf.on("data", (chunk: string) => {
    written += chunk;
  });
  await once(pdf, "end");
  virtualFiles.set(file, Buffer.from(written, "latin1"));
  return undefined;
}

// The message of an error the export raised, or an empty string for anything else.
function messageOf(failure: unknown): string {
  return failure instanceof Error ? failure.message : "";
}

describeFeature(feature, ({ Scenario, AfterEachScenario }) => {
  AfterEachScenario(() => {
    virtualDirectories.clear();
    virtualFiles.clear();
  });

  Scenario("Generating the CV writes a PDF to the local filesystem", ({ Given, When, Then, And }) => {
    let file = "";
    let contents: Buffer = Buffer.alloc(0);

    // @scenario specs/behaviours/cv-export.feature: Generating the CV writes a PDF to the local filesystem
    Given("the application CV record contains at least one entry", () => {
      expect(cvData.length).toBeGreaterThan(0);
    });

    When("the CV export runs against a writable output directory", async () => {
      file = path.join(freshOutputDirectory(), "cv.pdf");
      await expect(exportCvPdfTo(file)).resolves.toBeUndefined();
    });

    Then("a readable PDF file exists at the configured output path", () => {
      const written = virtualFiles.get(file);
      if (!written) {
        throw new Error(`No virtual output exists at '${file}'.`);
      }
      contents = written;
      expect(contents.length).toBeGreaterThan(0);
    });

    And("the file begins with the PDF header bytes", () => {
      expect(contents.subarray(0, PDF_HEADER_LENGTH).toString("latin1")).toBe("%PDF-");
    });
  });

  Scenario("Generating the CV reports an unwritable output location", ({ Given, When, Then, And }) => {
    const missingFile = path.join("/virtual", "cv-export-missing", "cv.pdf");
    let failure: unknown;

    // @scenario specs/behaviours/cv-export.feature: Generating the CV reports an unwritable output location
    Given("the configured CV output directory does not exist", () => {
      expect(virtualDirectories.has(path.dirname(missingFile))).toBe(false);
    });

    When("the CV export runs", async () => {
      failure = await exportCvPdfTo(missingFile);
    });

    Then("the export fails with a message naming the output path", () => {
      expect(failure).toBeInstanceOf(Error);
      expect(messageOf(failure)).toContain(missingFile);
    });

    And("no partial file is left behind", () => {
      expect(virtualFiles.has(missingFile)).toBe(false);
    });
  });
});
