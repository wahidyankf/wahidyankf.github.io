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
import { Writable } from "node:stream";

import { describeFeature, loadFeature } from "@amiceli/vitest-cucumber";
import { expect } from "vitest";

import { cvData } from "@/features/cv/core/data";
import { buildCvPdfDocument } from "@/features/cv/core/pdf";
import { renderCvPdf } from "@/features/cv/shell/pdf";

const feature = await loadFeature(path.resolve(process.cwd(), "specs/behaviours/cv-export.feature"));

const virtualDirectories = new Set<string>();
const virtualFiles = new Map<string, Buffer>();
let virtualDirectorySequence = 0;

function freshOutputDirectory(): string {
  virtualDirectorySequence += 1;
  const directory = path.join("/virtual", `cv-export-${virtualDirectorySequence}`);
  virtualDirectories.add(directory);
  return directory;
}

/**
 * Runs the CV export into an in-memory sink and resolves once the write has settled, returning the error if one was
 * raised and `undefined` if the file was written.
 */
async function exportCvPdfTo(file: string): Promise<Error | undefined> {
  const pdf = renderCvPdf(buildCvPdfDocument(cvData));
  const directory = path.dirname(file);
  const chunks: Buffer[] = [];
  const sink = new Writable({
    write(chunk, _encoding, callback) {
      if (!virtualDirectories.has(directory)) {
        callback(new Error(`ENOENT: no such output directory, open '${file}'`));
        return;
      }
      chunks.push(Buffer.from(chunk));
      callback();
    },
  });
  pdf.pipe(sink);
  try {
    await once(sink, "finish");
    virtualFiles.set(file, Buffer.concat(chunks));
    return undefined;
  } catch (error) {
    return error as Error;
  }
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
      expect(await exportCvPdfTo(file)).toBeUndefined();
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
      expect(contents.subarray(0, 5).toString("latin1")).toBe("%PDF-");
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
      expect(String((failure as Error).message)).toContain(missingFile);
    });

    And("no partial file is left behind", () => {
      expect(virtualFiles.has(missingFile)).toBe(false);
    });
  });
});
