/**
 * File extraction helpers
 *
 * Pulls plain text from PDF and Word documents in the browser so we can
 * forward the content to the AI without having to upload binary blobs
 * through the edge function. Images are passed through as base64 instead
 * (handled by the calling code).
 */

import mammoth from "mammoth";
import * as pdfjsLib from "pdfjs-dist";

// Configure pdf.js to use its bundled worker. Vite resolves the URL at
// build time so the worker is served alongside the rest of the bundle.
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";
pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

/** Extract plain text from a PDF file. */
export async function extractPdfText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;

  const pages: string[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ");
    pages.push(pageText);
  }
  return pages.join("\n\n");
}

/** Extract plain text from a Word (.docx) file. */
export async function extractDocxText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  return result.value;
}

/** Convert a file to a base64 string (data portion only, no prefix). */
export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * High-level helper that returns either extracted text (for PDFs and
 * Word documents) or the raw base64 data plus mime type (for images).
 */
export interface ExtractedFile {
  kind: "text" | "image";
  text?: string;
  base64?: string;
  mimeType: string;
  name: string;
}

export async function extractFile(file: File): Promise<ExtractedFile> {
  const name = file.name;
  const mimeType = file.type;

  if (mimeType === "application/pdf" || name.toLowerCase().endsWith(".pdf")) {
    const text = await extractPdfText(file);
    return { kind: "text", text, mimeType, name };
  }

  if (
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    name.toLowerCase().endsWith(".docx")
  ) {
    const text = await extractDocxText(file);
    return { kind: "text", text, mimeType, name };
  }

  if (mimeType.startsWith("image/")) {
    const base64 = await fileToBase64(file);
    return { kind: "image", base64, mimeType, name };
  }

  // Fallback: treat as plain text.
  const text = await file.text();
  return { kind: "text", text, mimeType, name };
}