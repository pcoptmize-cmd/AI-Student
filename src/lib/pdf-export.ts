/**
 * PDF export helper
 *
 * Generates a PDF from arbitrary Arabic markdown content. jsPDF on its
 * own ships only Latin fonts which causes Arabic to render as broken
 * glyphs, so instead we paint the content into an off-screen, RTL,
 * styled DOM node, snapshot it with html2canvas, and embed the
 * resulting image into a paginated PDF. This preserves Arabic shaping,
 * markdown formatting and the platform colors.
 *
 * To avoid the previous bug where text was cut horizontally between two
 * pages, the snapshot is sliced into page-sized canvases instead of
 * being negatively offset on each page. Each slice is also nudged up
 * to the nearest line boundary so a paragraph never gets split.
 */

import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";

/** Convert minimal markdown (headings, bullets, bold) into safe HTML. */
function markdownToHtml(input: string): string {
  // Escape HTML first to avoid injection from generated content.
  const escape = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const lines = escape(input).split(/\r?\n/);
  const out: string[] = [];
  let listOpen = false;

  const closeList = () => {
    if (listOpen) {
      out.push("</ul>");
      listOpen = false;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      closeList();
      continue;
    }
    // Headings
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      out.push(`<h${level}>${heading[2]}</h${level}>`);
      continue;
    }
    // Bullet items
    if (/^[-*]\s+/.test(line)) {
      if (!listOpen) {
        out.push("<ul>");
        listOpen = true;
      }
      out.push(`<li>${formatInline(line.replace(/^[-*]\s+/, ""))}</li>`);
      continue;
    }
    closeList();
    out.push(`<p>${formatInline(line)}</p>`);
  }
  closeList();
  return out.join("");
}

/** Apply inline markdown (bold and italic) to a single line. */
function formatInline(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|\W)\*(.+?)\*(?=\W|$)/g, "$1<em>$2</em>");
}

/**
 * Render the supplied markdown into a downloadable, multi-page PDF.
 * The DOM container is detached from the user-visible layout and
 * removed once rasterisation finishes.
 */
export async function exportSummaryToPdf(title: string, content: string) {
  const safeTitle = (title || "summary").trim();
  const html = markdownToHtml(content || "");

  // Build the off-screen render target.
  const container = document.createElement("div");
  container.setAttribute("dir", "rtl");
  container.style.cssText = [
    "position:fixed",
    "inset-inline-start:-10000px",
    "top:0",
    "width:794px", // A4 width in CSS pixels at 96 DPI
    "padding:48px",
    "background:#ffffff",
    "color:#0f172a",
    "font-family:'Cairo','Tajawal','Segoe UI',sans-serif",
    "font-size:15px",
    "line-height:1.85",
    "direction:rtl",
    "text-align:right",
  ].join(";");

  container.innerHTML = `
    <style>
      .pdf-title { font-size: 26px; font-weight: 800; color: #0d9488; margin: 0 0 8px; }
      .pdf-meta { font-size: 12px; color: #64748b; margin-bottom: 24px; border-bottom: 2px solid #14b8a6; padding-bottom: 12px; }
      .pdf-body h1 { font-size: 22px; font-weight: 800; margin: 18px 0 8px; color: #0f172a; }
      .pdf-body h2 { font-size: 18px; font-weight: 700; margin: 16px 0 6px; color: #0f766e; }
      .pdf-body h3 { font-size: 16px; font-weight: 700; margin: 14px 0 6px; color: #0f172a; }
      .pdf-body p  { margin: 6px 0; }
      .pdf-body ul { padding-inline-start: 20px; margin: 6px 0; }
      .pdf-body li { margin: 4px 0; }
      .pdf-body strong { color: #0d9488; }
      .pdf-footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8; text-align: center; }
    </style>
    <h1 class="pdf-title">${safeTitle.replace(/</g, "&lt;")}</h1>
    <div class="pdf-meta">${new Date().toLocaleDateString("ar-EG", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })} &middot; StudentAI</div>
    <div class="pdf-body">${html}</div>
    <div class="pdf-footer">تم التوليد بواسطة StudentAI</div>
  `;

  document.body.appendChild(container);

  try {
    const canvas = await html2canvas(container, {
      scale: 2, // higher resolution for crisper text
      backgroundColor: "#ffffff",
      useCORS: true,
      logging: false,
    });

    const pdf = new jsPDF({ unit: "pt", format: "a4" });
    const pageWidthPt = pdf.internal.pageSize.getWidth();
    const pageHeightPt = pdf.internal.pageSize.getHeight();

    // Pixels per PDF point along the source image (kept identical for
    // both axes because we render at uniform scale).
    const pxPerPt = canvas.width / pageWidthPt;
    const pageHeightPx = Math.floor(pageHeightPt * pxPerPt);

    // The rasterised text uses a known line height; rounding the cut
    // line to a multiple of this value prevents a single line of text
    // being split between two PDF pages.
    const sourceLineHeight = Math.round(15 * 1.85 * 2); // px (font * line-height * scale)

    let renderedHeight = 0;
    let pageIndex = 0;

    while (renderedHeight < canvas.height) {
      // Compute how many source pixels fit on the next page, then
      // shrink to the nearest full line so paragraphs stay intact.
      const remaining = canvas.height - renderedHeight;
      let sliceHeight = Math.min(pageHeightPx, remaining);
      if (sliceHeight < remaining) {
        const aligned =
          Math.floor(sliceHeight / sourceLineHeight) * sourceLineHeight;
        if (aligned >= sourceLineHeight) sliceHeight = aligned;
      }

      // Render the slice into its own canvas so we can embed it
      // directly without offset tricks.
      const slice = document.createElement("canvas");
      slice.width = canvas.width;
      slice.height = sliceHeight;
      const ctx = slice.getContext("2d");
      if (!ctx) break;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(
        canvas,
        0,
        renderedHeight,
        canvas.width,
        sliceHeight,
        0,
        0,
        canvas.width,
        sliceHeight
      );

      const slicePtHeight = sliceHeight / pxPerPt;
      if (pageIndex > 0) pdf.addPage();
      pdf.addImage(
        slice.toDataURL("image/jpeg", 0.92),
        "JPEG",
        0,
        0,
        pageWidthPt,
        slicePtHeight
      );
      renderedHeight += sliceHeight;
      pageIndex += 1;
    }

    pdf.save(`${safeTitle}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}