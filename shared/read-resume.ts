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
