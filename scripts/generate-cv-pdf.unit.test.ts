import { once } from "node:events";
import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { generateCvPdf } from "./generate-cv-pdf.ts";

// The first bytes of every PDF file, which the header names as its version.
const PDF_HEADER_LENGTH = 5;

describe("generateCvPdf", () => {
  it("writes the CV as a PDF to the stream it opens, then reports the path", async () => {
    const stream = new PassThrough();
    // Latin-1 keeps one character per byte, so the header reads the same as its bytes.
    stream.setEncoding("latin1");
    let written = "";
    stream.on("data", (chunk: string) => {
      written += chunk;
    });
    const createStream = vi.fn<(_path: string) => typeof stream>(() => stream);
    const log = vi.fn<(line: string) => void>();

    generateCvPdf("/out/cv.pdf", createStream, log);
    await once(stream, "end");

    expect(createStream).toHaveBeenCalledWith("/out/cv.pdf");
    expect(written.slice(0, PDF_HEADER_LENGTH)).toBe("%PDF-");
    expect(log).toHaveBeenCalledWith("Generated CV PDF at /out/cv.pdf");
  });
});
