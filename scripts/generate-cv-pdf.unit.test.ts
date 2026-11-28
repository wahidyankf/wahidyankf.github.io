import { once } from "node:events";
import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { generateCvPdf } from "./generate-cv-pdf.ts";

describe("generateCvPdf", () => {
  it("writes the CV as a PDF to the stream it opens, then reports the path", async () => {
    const stream = new PassThrough();
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    const createStream = vi.fn(() => stream);
    const log = vi.fn();

    generateCvPdf("/out/cv.pdf", createStream, log);
    await once(stream, "end");

    expect(createStream).toHaveBeenCalledWith("/out/cv.pdf");
    expect(Buffer.concat(chunks).subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(log).toHaveBeenCalledWith("Generated CV PDF at /out/cv.pdf");
  });
});
