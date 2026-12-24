// @vitest-environment node
import path from "node:path";
import { once } from "node:events";
import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { runScriptAsEntryPoint } from "@/test/entry-point";

// The output stream is replaced by an in-memory one, so the test writes no file.
const createWriteStream = vi.hoisted(() =>
  vi.fn<(_path: string) => NodeJS.WritableStream>((_path: string): NodeJS.WritableStream => new PassThrough()),
);

vi.mock("node:fs", () => ({ default: { createWriteStream } }));

const SCRIPT = fileURLToPath(new URL("generate-cv-pdf.ts", import.meta.url));
const APP_ROOT = fileURLToPath(new URL("..", import.meta.url));
const PDF_SIGNATURE = "%PDF-";

describe("generate-cv-pdf entry point", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the CV as a PDF into the public directory and names the file it wrote", async () => {
    const outputPath = path.resolve(APP_ROOT, "public/wahidyankf-kresna-fridayoka-cv.pdf");
    const stream = new PassThrough();
    stream.setEncoding("latin1");
    let written = "";
    stream.on("data", (text: string) => {
      written += text;
    });
    createWriteStream.mockReturnValueOnce(stream);
    const log = vi.spyOn(console, "log").mockImplementation((): void => undefined);
    const finished = once(stream, "finish");

    await runScriptAsEntryPoint(SCRIPT, []);
    await finished;

    expect(createWriteStream).toHaveBeenCalledWith(outputPath);
    expect(written.slice(0, PDF_SIGNATURE.length)).toBe(PDF_SIGNATURE);
    expect(log).toHaveBeenCalledWith(`Generated CV PDF at ${outputPath}`);
  });
});
