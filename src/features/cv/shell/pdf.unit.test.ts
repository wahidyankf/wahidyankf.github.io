import { describe, it, expect } from "vitest";
import { renderCvPdf } from "./pdf";
import type { CvPdfDocumentModel } from "@/features/cv/core/pdf";

// Named values that the checks below compare against.
const NUMBER_5 = 5;

const document: CvPdfDocumentModel = {
  contactLine: "Email: test@example.com",
  education: [],
  experience: [
    {
      details: ["Did the work."],
      meta: ["Skills: Testing"],
      organization: "Org",
      period: "2020 - Present",
      title: "Role",
    },
  ],
  honors: [],
  languages: [{ name: "English", proficiency: "Native" }],
  name: "Test Person",
  summary: ["A summary paragraph."],
  tagline: "Test Tagline",
};

const collectPdfBuffer = async (): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const pdf = renderCvPdf(document);
    const chunks: Buffer[] = [];
    pdf.on("data", (chunk: unknown) => {
      if (Buffer.isBuffer(chunk)) {
        chunks.push(chunk);
      }
    });
    pdf.on("end", () => {
      resolve(Buffer.concat(chunks));
    });
    pdf.on("error", reject);
  });

describe("renderCvPdf", () => {
  it("produces a valid PDF byte stream", async () => {
    const buffer = await collectPdfBuffer();
    expect(buffer.subarray(0, NUMBER_5).toString("ascii")).toBe("%PDF-");
    expect(buffer.length).toBeGreaterThan(0);
  });
});
