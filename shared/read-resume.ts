import { unzipSync } from "fflate";
export function wordText(bytes: Uint8Array) {
  let size = 0;
  const files = unzipSync(bytes, {
    filter(f) {
      if (f.name !== "word/document.xml") return false;
      size += f.originalSize;
      if (size > 4000000 || !f.originalSize)
        throw Error(
          "This document is too large. Paste your project text instead.",
        );
      return true;
    },
  });
  const xml = files["word/document.xml"];
  if (!xml) throw Error("Choose a valid DOCX document.");
  const source = new TextDecoder().decode(xml);
  return source
    .replace(/<\/w:p>|<w:(?:br|tab)\b[^>]*>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'");
}
export async function readResume(file: File) {
  if (!file.size || file.size > 5 * 1024 * 1024)
    throw Error("Choose a non-empty file up to 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (/\.txt$/i.test(file.name)) return new TextDecoder().decode(bytes);
  if (/\.docx$/i.test(file.name)) return wordText(bytes);
  if (!/\.pdf$/i.test(file.name))
    throw Error("Use PDF, DOCX or TXT, or paste your résumé.");
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return extractPdf(bytes, pdf);
}
export async function extractPdf(
  bytes: Uint8Array,
  pdf: typeof import("pdfjs-dist"),
) {
  const task = pdf.getDocument({
    data: bytes,
    stopAtErrors: true,
    useSystemFonts: true,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 12) throw Error("Use a document of up to 12 pages.");
    let text = "";
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let y: number | undefined;
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const line = item.transform[5];
        if (y !== undefined && Math.abs(line - y) > 3) text += "\n";
        text += item.str + (item.hasEOL ? "\n" : " ");
        if (text.length > 60000) throw Error("Paste a shorter excerpt.");
        y = line;
      }
      text += "\n";
      page.cleanup();
    }
    return text;
  } finally {
    await task.destroy();
  }
}
