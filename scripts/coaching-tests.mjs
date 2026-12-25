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
test("Local Word and text imports strip identity lines and preserve exact project evidence", async () => {
  const line = "Built a React dashboard to compare bus delays.";
  const archive = zipSync({
    "word/document.xml": strToU8(
      "<w:document><w:p><w:t>Dev Kumar</w:t></w:p><w:p><w:t>SQL, JavaScript, C++</w:t></w:p><w:p><w:t>" +
        line +
        "</w:t></w:p></w:document>",
    ),
    "docProps/core.xml": strToU8("Excel"),
  });
  const raw = wordText(archive);
  const file = new File([archive], "test.docx");
  assert.equal(await readResume(file), raw);
  assert.equal(await readResume(new File([line], "example.txt")), line);
  const draft = resumeDraft(
    raw +
      "\nBuilt an app for ABC University\nWrote to dev@example.com about Excel\nNever used Python\nDeveloped for Dev Kumar under NDA.",
  );
  assert.deepEqual(draft.projects, [line]);
  assert.deepEqual(
    draft.skills.sort(),
    ["C++", "JavaScript", "React", "SQL"].sort(),
  );
  assert(privateLine("Call +91 99999 99999"));
  assert(privateLine("https://personal.example"));
  assert(!extractSkills("JavaScript").includes("Java"));
  assert.throws(() => wordText(zipSync({ "broken.xml": strToU8("no") })));
  await assert.rejects(
    readResume(new File([new Uint8Array(5300000)], "big.txt")),
  );
  for (let i = 0; i < 5; i++) assert.equal(interview(i).length, 3);
});
