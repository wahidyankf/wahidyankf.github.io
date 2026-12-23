import PdfKitDocument from "pdfkit";
import type { CvPdfDocumentModel, CvPdfSection } from "@/features/cv/core/pdf";

// The ATS resume palette, and the whole of it: navy for section headings,
// gray for secondary lines, black for body text. These values are held here
// rather than imported, so changing one is a deliberate divergence from the
// printed resume rather than a sync with it.
const COLORS = {
  navy: "#1F4E79",
  gray: "#6B7280",
  black: "#000000",
};

// The page margins, in points: top, bottom, left, and right.
const PAGE_MARGINS = { top: 44, bottom: 54, left: 50, right: 50 };

// The footer sits this far above the bottom edge of the page.
const FOOTER_MARGIN_FROM_BOTTOM = 34;

const FONT_SIZE = {
  name: 22,
  tagline: 13,
  contact: 10,
  sectionHeading: 13,
  entryTitle: 11.5,
  entrySubtitle: 10.5,
  body: 10.5,
  meta: 9.5,
  footer: 9,
};

// The vertical space, in lines, between the blocks of the page.
const GAP = {
  afterName: 0.15,
  afterTagline: 0.3,
  afterContact: 0.8,
  beforeHeading: 0.8,
  afterHeading: 0.35,
  afterSubtitle: 0.25,
  betweenBullets: 0.15,
  afterEntry: 0.6,
  afterParagraph: 0.4,
  afterLanguage: 0.15,
};

const LINE_GAP = { body: 3, meta: 2 };
const BULLET_INDENT = 10;

export const renderCvPdf = (document: CvPdfDocumentModel): PDFKit.PDFDocument => {
  const pdf = new PdfKitDocument({
    size: "A4",
    bufferPages: true,
    margins: PAGE_MARGINS,
  });

  const addSectionHeading = (title: string): void => {
    pdf.moveDown(GAP.beforeHeading);
    pdf.font("Helvetica-Bold").fontSize(FONT_SIZE.sectionHeading).fillColor(COLORS.navy).text(title);
    pdf.moveDown(GAP.afterHeading);
  };

  const addSections = (heading: string, entries: readonly CvPdfSection[]): void => {
    if (entries.length === 0) {
      return;
    }

    addSectionHeading(heading);
    for (const entry of entries) {
      pdf.font("Helvetica-Bold").fontSize(FONT_SIZE.entryTitle).fillColor(COLORS.black).text(entry.title);
      const subtitle = [entry.organization, entry.period].filter((part) => part !== "").join(" · ");
      if (subtitle !== "") {
        pdf.font("Helvetica-Bold").fontSize(FONT_SIZE.entrySubtitle).fillColor(COLORS.black).text(subtitle);
      }
      pdf.moveDown(GAP.afterSubtitle);
      pdf.font("Helvetica").fontSize(FONT_SIZE.body).fillColor(COLORS.black);
      for (const bullet of entry.details) {
        pdf.text(`-  ${bullet}`, { indent: BULLET_INDENT, lineGap: LINE_GAP.body });
        pdf.moveDown(GAP.betweenBullets);
      }
      for (const line of entry.meta) {
        pdf.fontSize(FONT_SIZE.meta).fillColor(COLORS.gray).text(line, { lineGap: LINE_GAP.meta });
      }
      pdf.moveDown(GAP.afterEntry);
    }
  };

  const addFooters = (name: string): void => {
    const range = pdf.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      pdf.switchToPage(i);
      const { left, right, bottom } = pdf.page.margins;
      // Drawing this close to the bottom edge sits inside the page's normal bottom
      // margin band; pdfkit treats any text() beyond the margin-defined content
      // area as an overflow and silently starts a new page. Zero the bottom
      // margin for this one draw so it lands on the current page instead.
      pdf.page.margins.bottom = 0;
      pdf
        .font("Helvetica")
        .fontSize(FONT_SIZE.footer)
        .fillColor(COLORS.gray)
        .text(`${name} | Page ${i - range.start + 1}`, left, pdf.page.height - FOOTER_MARGIN_FROM_BOTTOM, {
          width: pdf.page.width - left - right,
          align: "right",
        });
      pdf.page.margins.bottom = bottom;
    }
  };

  pdf.font("Helvetica-Bold").fontSize(FONT_SIZE.name).fillColor(COLORS.black).text(document.name, { align: "center" });
  pdf.moveDown(GAP.afterName);
  pdf
    .font("Helvetica-Bold")
    .fontSize(FONT_SIZE.tagline)
    .fillColor(COLORS.navy)
    .text(document.tagline, { align: "center" });
  pdf.moveDown(GAP.afterTagline);
  pdf
    .font("Helvetica")
    .fontSize(FONT_SIZE.contact)
    .fillColor(COLORS.black)
    .text(document.contactLine, { align: "center" });
  pdf.moveDown(GAP.afterContact);

  if (document.summary.length > 0) {
    addSectionHeading("Summary");
    pdf.font("Helvetica").fontSize(FONT_SIZE.body).fillColor(COLORS.black);
    for (const paragraph of document.summary) {
      pdf.text(paragraph, { lineGap: LINE_GAP.body });
      pdf.moveDown(GAP.afterParagraph);
    }
  }

  addSections("Experience", document.experience);
  addSections("Education", document.education);
  addSections("Honors & Awards", document.honors);

  if (document.languages.length > 0) {
    addSectionHeading("Languages");
    pdf.font("Helvetica").fontSize(FONT_SIZE.body).fillColor(COLORS.black);
    for (const { name, proficiency } of document.languages) {
      pdf.text(`${name} — ${proficiency}`, { lineGap: LINE_GAP.body });
      pdf.moveDown(GAP.afterLanguage);
    }
  }

  addFooters(document.name);
  pdf.end();
  return pdf;
};
