/**
 * Step definitions for the CV export feature, bound at the integration level.
 *
 * Covers: specs/behaviours/cv-export.feature (every scenario, against real temporary directories)
 *
 * This is the binding that runs against the real filesystem. Each scenario writes into an isolated temporary directory,
 * reads the bytes back from disk, and removes the directory afterwards. It lives under tests/integration/ because the
 * integration project runs in the node environment with no DOM setup file.
 */
import path from "node:path";
import { createWriteStream, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { once } from "node:events";
import { tmpdir } from "node:os";

import { loadFeature, describeFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";

import { cvData } from "@/features/cv/core/data";
import { buildCvPdfDocument } from "@/features/cv/core/pdf";
import { renderCvPdf } from "@/features/cv/shell/pdf";

const PDF_HEADER_LENGTH = 5;

const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/cv-export.feature"));

const tmpDirs: string[] = [];

function makeOutputDirectory(): string {
  const directory = mkdtempSync(path.join(tmpdir(), "cv-export-"));
  tmpDirs.push(directory);
  return directory;
}

/**
 * Runs the CV export the way `generate:cv-pdf` runs it and resolves once the write has settled, returning the error if
 * one was raised and `undefined` if the file was written.
 *
 * @param {string} file - The path the PDF is written to.
 * @returns {Promise<Error | undefined>} The error the write raised, or `undefined` when the file was written.
 */
async function exportCvPdfTo(file: string): Promise<Error | undefined> {
  const pdf = renderCvPdf(buildCvPdfDocument(cvData));
  const sink = createWriteStream(file);
  pdf.pipe(sink);
  try {
    // `renderCvPdf` has already called `end()`, so the document is complete and only the write is in flight. Awaiting
    // `finish` is what makes a caller read a whole file rather than whatever happened to be flushed. The same await
    // rejects when the stream emits `error`, which is how a write into a missing directory surfaces.
    await once(sink, "finish");
    return undefined;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}

// The message of an error the export raised, or an empty string for anything else.
function messageOf(failure: unknown): string {
  return failure instanceof Error ? failure.message : "";
}

describeFeature(feature, ({ Scenario, AfterEachScenario }) => {
  AfterEachScenario(() => {
    for (const dir of tmpDirs.splice(0)) {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  Scenario("Generating the CV writes a PDF to the local filesystem", ({ Given, When, Then, And }) => {
    let file = "";
    let contents: Buffer = Buffer.alloc(0);

    // @scenario specs/behaviours/cv-export.feature: Generating the CV writes a PDF to the local filesystem
    Given("the application CV record contains at least one entry", () => {
      expect(cvData.length).toBeGreaterThan(0);
    });

    When("the CV export runs against a writable output directory", async () => {
      file = path.join(makeOutputDirectory(), "cv.pdf");
      await expect(exportCvPdfTo(file)).resolves.toBeUndefined();
    });

    Then("a readable PDF file exists at the configured output path", () => {
      contents = readFileSync(file);
      expect(contents.length).toBeGreaterThan(0);
    });

    And("the file begins with the PDF header bytes", () => {
      expect(contents.subarray(0, PDF_HEADER_LENGTH).toString("latin1")).toBe("%PDF-");
    });
  });

  Scenario("Generating the CV reports an unwritable output location", ({ Given, When, Then, And }) => {
    let missingDirectory = "";
    let missingFile = "";
    let failure: unknown;

    // @scenario specs/behaviours/cv-export.feature: Generating the CV reports an unwritable output location
    Given("the configured CV output directory does not exist", () => {
      // Created and immediately removed, rather than naming a path that was never there. The parent is a real temp
      // location this process owns, and the only thing missing is the directory the export was told to write into.
      missingDirectory = makeOutputDirectory();
      rmSync(missingDirectory, { force: true, recursive: true });
      missingFile = path.join(missingDirectory, "cv.pdf");
      expect(existsSync(missingDirectory)).toBe(false);
    });

    When("the CV export runs", async () => {
      failure = await exportCvPdfTo(missingFile);
    });

    Then("the export fails with a message naming the output path", () => {
      expect(failure).toBeInstanceOf(Error);
      expect(messageOf(failure)).toContain(missingFile);
    });

    And("no partial file is left behind", () => {
      expect(existsSync(missingFile)).toBe(false);
    });
  });
});
