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
test("Provider may select only existing excerpts and receives no profile or contact fields", async (t) => {
  const oldKey = process.env.GEMINI_API_KEY,
    oldMode = process.env.OH_AI;
  process.env.GEMINI_API_KEY = "placeholder";
  process.env.OH_AI = "enabled";
  t.after(() => {
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = oldKey;
    if (oldMode === undefined) delete process.env.OH_AI;
    else process.env.OH_AI = oldMode;
  });
  const me = {
    id: "mock",
    role: "candidate",
    email: "private@example.org",
    profile: {
      name: "Dev Kumar",
      skills: "React",
      pay: 600,
      project: "unshared",
    },
  };
  let answer = "[0]";
  const stub = t.mock.method(globalThis, "fetch", async (url, options) => {
    const data = JSON.parse(JSON.parse(options.body).contents[0].parts[0].text);
    assert.deepEqual(Object.keys(data), ["career", "snippets"]);
    assert.doesNotMatch(
      JSON.stringify(data),
      /Kumar|private@example.org|unshared|600/,
    );
    return Response.json({
      candidates: [{ content: { parts: [{ text: answer }] } }],
    });
  });
  const request = {
    mode: "draft",
    snippets: ["Built an interactive dashboard using React."],
    cloud: true,
  };
  const r = await coach(me, request);
  assert.deepEqual(r.selected, request.snippets);
  answer = "[8]";
  assert.equal((await coach(me, request)).fallback, true);
  answer = '["Invented an achievement"]';
  assert.deepEqual((await coach(me, request)).selected, []);
  await assert.rejects(
    coach(me, { ...request, snippets: ["Built a page for Dev Kumar."] }),
  );
  await assert.rejects(coach(me, { ...request, cloud: false }));
  assert.equal(stub.mock.callCount(), 3);
  const db = (await import("../dist/api/db.js")).default;
  const priorQuery = db.query;
  db.query = async () => [];
  t.after(() => {
    db.query = priorQuery;
  });
  stub.mock.mockImplementation(async (url, options) => {
    const input = JSON.parse(
      JSON.parse(options.body).contents[0].parts[0].text,
    );
    assert.equal(input.reportedSkills[0], "React");
    assert.doesNotMatch(
      JSON.stringify(input),
      /Kumar|private@example.org|unshared|600/,
    );
    return Response.json({
      candidates: [
        {
          content: { parts: [{ text: "Try an accessible navigation menu." }] },
        },
      ],
    });
  });
  const question = {
    mode: "chat",
    cloud: true,
    question: "What should I build next?",
  };
  const reply = await coach(me, question);
  assert.equal(reply.source, "Gemini");
  assert.match(reply.answer, /navigation/);
  assert.equal(
    (await coach(me, { ...question, cloud: false })).source,
    "Local",
  );
  assert.equal(
    (await coach(me, { ...question, question: "Explain my rank" })).source,
    "Passport record",
  );
  assert.equal(stub.mock.callCount(), 4);
  stub.mock.mockImplementation(async () => Response.json({}, { status: 503 }));
  assert.equal((await coach(me, question)).fallback, true);
});
