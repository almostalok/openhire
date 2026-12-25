import { test } from "node:test";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import {
  resumeDraft,
  extractSkills,
  privateLine,
  interview,
} from "../dist/shared/portfolio.js";
import {
  wordText,
  readResume,
  extractPdf,
} from "../dist/shared/read-resume.js";
test("A text PDF produces the original project line", async () => {
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const line = "Built a SQL dashboard for a local team.";
  const stream = "BT /F1 12 Tf 50 700 Td (" + line + ") Tj ET";
  let data = "%PDF-1.4\n";
  const rows = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  ];
  let index = "xref\n0 6\n0000000000 65535 f \n";
  rows.forEach((s, i) => {
    index += String(data.length).padStart(10, "0") + " 00000 n \n";
    data += i + 1 + " 0 obj\n" + s + "\nendobj\n";
  });
  data +=
    index +
    "trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n" +
    data.length +
    "\n%%EOF";
  assert.equal(
    (await extractPdf(new TextEncoder().encode(data), pdf)).trim(),
    line,
  );
});
import { coach } from "../dist/api/coach.js";
