import "reflect-metadata";
import { createRequire } from "node:module";
const mailer = createRequire(import.meta.url)("nodemailer").default;
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import db from "../dist/api/db.js";
import routes from "../dist/api/routes.js";
import services from "../dist/api/services.js";
import indexJobs from "../dist/api/indexJobs.js";
import filters from "../dist/shared/jobFilters.js";
test("Only open postings with source metadata enter job results", () => {
  const now = Date.parse("2027-01-01T10:00:00Z");
  const url = "https://useastra.in/jobs/example-12345";
  const html =
    '<script type="application/ld+json">' +
    JSON.stringify({
      "@graph": [
        {
          "@type": "JobPosting",
          title: "Software Developer",
          datePosted: "2026-12-31",
          hiringOrganization: { name: "Example" },
          employmentType: "FULL_TIME",
        },
      ],
    }) +
    "</script> Apply now Where Pune (Hybrid) 0–2 years SQL";
  const job = indexJobs.vacancy("Astra", url, html, now);
  assert.ok(
    filters.matches(
      job,
      {
        ...filters.allFilters,
        mode: "Hybrid",
        city: "Pune",
        field: "Software development",
        years: "2",
        jobType: "Full-time",
      },
      "SQL",
    ),
  );
  assert.equal(indexJobs.vacancy("Astra", url, "(Closed) " + html, now), null);
  assert.equal(
    indexJobs.vacancy("Astra", url, html.replace("Apply now", ""), now),
    null,
  );
  assert.equal(Date.parse(job.expires) - now, 86400000);
});
if (process.env.OH_DISPOSABLE_TEST_PG) {
  const target = new URL(process.env.OH_DISPOSABLE_TEST_PG);
  assert.ok(["localhost", "127.0.0.1"].includes(target.hostname));
  assert.match(target.pathname, /^\/oh_test_[a-f0-9]{20}$/);
  assert.equal(target.search, "");
}
Object.assign(process.env, {
  OH_DATA: "memory://",
  DATABASE_URL: process.env.OH_DISPOSABLE_TEST_PG || "",
  OH_DEMO: "0",
  OH_VALIDATED_PATHS: "1",
  OH_SMTP_URL: "",
  OH_BREVO_KEY: "",
  OH_FREE_PILOT: "0",
  OH_AUTHORIZED_FEEDS: "[]",
  OH_REQUIRE_VERIFICATION: "1",
  OH_AI: "off",
  STRIPE_SECRET_KEY: "",
});
const api = new routes.Hiring();
function client() {
  const req = { headers: { cookie: "" } };
  const run = (action, b = {}) =>
    action
      ? api.run(action, b, req, {
          cookie(k, v) {
            req.headers.cookie = k + "=" + v;
          },
        })
      : api.state(req);
  run.pdf = async (id) => {
    let bytes;
    await api.document(req, id, {
      setHeader() {},
      end(v) {
        bytes = v;
      },
    });
    return bytes;
  };
  return run;
}
const ops = client(),
  team = client(),
  user = client();
const account = {
  password: "only for these tests",
  role: "employer",
  company: "Test Studio",
};
const job = {
  title: "Analyst",
  description: "Create a dashboard for our product team.",
  path: 1,
  mode: "Hybrid",
  city: "Mumbai",
  experience: "0-2 years",
  weights: [40, 35, 25],
  low: 5,
  high: 9,
  intern: false,
  benefits: "Health insurance",
  bonus: 1,
  bond: "None",
};
let employer;
before(async () => {
  await db.connect();
  const admin = await ops("register", { ...account, email: "ops@example.org" });
  for (const scope of ["ASSESSMENT", "VERIFICATION", "SOURCE", "BILLING"])
    process.env["OH_" + scope + "_IDS"] = admin.me.id;
  employer = (await team("register", { ...account, email: "team@example.org" }))
    .me.id;
  await user("register", {
    ...account,
    email: "person@example.org",
    role: "candidate",
    profile: {
      name: "Test Person",
      pay: 6,
      skills: "SQL",
      years: 1,
      project: "Built a reporting dashboard for a small retailer.",
    },
  });
});
after(() => db.closeDb());
test("Recovery rejects wrong and replayed codes and signs out every session", async () => {
  const first = client(),
    second = client(),
    reset = client(),
    email = "recovery@example.org";
  const orig = mailer.createTransport;
  let code;
  try {
    await first("register", { ...account, email });
    await second("login", { ...account, email });
    process.env.OH_SMTP_URL = "smtp://example.invalid";
    process.env.OH_MAIL_FROM = "test@example.invalid";
    mailer.createTransport = () => ({
      sendMail: async ({ text }) => {
        code = text.match(/[a-f0-9]{32}/)[0];
      },
    });
    assert.deepEqual(
      await reset("requestRecovery", { email: "missing@example.org" }),
      { ok: true },
    );
    assert.equal(code, undefined);
    await reset("requestRecovery", { email });
    assert.ok(code);
    const body = { email, password: "replacement test value", code };
    await assert.rejects(reset("recover", { ...body, code: "x".repeat(32) }));
    await reset("recover", body);
    assert.equal((await first()).me, null);
    assert.equal((await second()).me, null);
    await assert.rejects(reset("recover", body));
    await assert.rejects(second("login", { ...account, email }));
    assert.equal((await first("login", body)).me.email, email);
  } finally {
    mailer.createTransport = orig;
    process.env.OH_SMTP_URL = "";
  }
});
test("Email reminders require a confirmed address and explicit opt-in", async () => {
  await assert.rejects(user("alerts", { enabled: true }));
  await assert.rejects(user("confirmMail"));
  const original = mailer.createTransport;
  let code;
  try {
    mailer.createTransport = () => ({
      sendMail: async ({ text }) => {
        code = text.match(/[a-f0-9]{16}/)[0];
      },
    });
    process.env.OH_SMTP_URL = "smtp://example.invalid";
    process.env.OH_MAIL_FROM = "test@example.invalid";
    await user("confirmMail");
    assert.ok(code);
    await assert.rejects(user("confirmMail"));
    await assert.rejects(user("confirmMail", { code: "wrong" }));
    const confirmed = await user("confirmMail", { code });
    assert.equal(confirmed.workspace.emailVerified, true);
    assert.ok(!confirmed.workspace.emailAlerts);
    await assert.rejects(user("confirmMail", { code }));
    assert.equal(
      (await user("alerts", { enabled: true })).workspace.emailAlerts,
      true,
    );
  } finally {
    process.env.OH_SMTP_URL = "";
    mailer.createTransport = original;
  }
});
test("Organization approval and paid access are operator-only and payment references single-use", async () => {
  await assert.rejects(team("publish", job));
  await team("verification", { proof: "https://example.org/about" });
  const review = {
    id: employer,
    reason: "Organization checked against register",
    approve: true,
  };
  await assert.rejects(team("verifyTeam", review));
  await ops("verifyTeam", review);
  assert.equal((await team()).workspace.verified, true);
  await team("subscribe", { plan: "Growth" });
  const payment = {
    id: employer,
    reason: "test payment reference",
    plan: "Growth",
    until: new Date(Date.now() + 40 * 86400000).toISOString(),
  };
  await assert.rejects(user("activate", payment));
  await ops("activate", payment);
  assert.equal((await team()).workspace.limit, 10);
  await team("subscribe", { plan: "Growth" });
  await assert.rejects(ops("activate", payment), /already used/);
});
test("Reviewed work, correction, private PDF access and withdrawal", async () => {
  const draft = await user("draft", { text: "Early project draft" });
  assert.equal(draft.workspace.draft, "Early project draft");
  const work = {
    path: 1,
    answers: [11, 5],
    response:
      "Check missing dates and treat duplicate sales separately before reporting totals.",
  };
  const c = (await user("verifyWork", work)).credentials[0];
  assert.equal(c.status, "Pending");
  await assert.rejects(user("verifyWork", work));
  const review = {
    id: c.id,
    rubric: [12, 14, 16],
    note: "Add a reconciliation check to the daily totals.",
  };
  await assert.rejects(team("moderate", review));
  await ops("moderate", review);
  const market = await user("market", { id: c.id, share: true });
  assert.equal(market.credentials[0].score, 82);
  assert.equal(market.credentials[0].rank, 0);
  assert.equal(market.credentials[0].dimensions[0].average, undefined);
  const j = (await team("publish", job)).jobs[0];
  const bytes = Buffer.from("%PDF-1.4\n%%EOF");
  await user("document", { content: bytes.toString("base64") });
  const e = (
    await user("apply", { id: j.id, credential: c.id, document: true })
  ).entries[0];
  assert.equal(e.score, 82);
  const request = { task: "feedback", path: 1, ids: [e.id] };
  await assert.rejects(ops("assistant", request));
  await assert.rejects(user("assistant", request));
  const response = await team("assistant", request);
  assert.equal(response.source, "Local");
  assert.doesNotMatch(
    JSON.stringify(response),
    /Test Person|person@example.org/,
  );
  await assert.rejects(team.pdf(e.id));
  assert.equal((await team()).entries[0].hasDocument, false);
  await user("dispute", {
    id: c.id,
    note: "The last line already checks the daily totals.",
  });
  await ops("moderate", { ...review, rubric: [20, 14, 16] });
  const corrected = (await user()).entries[0];
  assert.equal(corrected.score, 90);
  assert.equal(corrected.changes.at(-1).before[0], 82);
  const reuse = { ...work, path: 3, answers: [200, 0], reuse: c.id };
  await assert.rejects(user("verifyWork", { ...reuse, path: 4 }));
  const second = (await user("verifyWork", reuse)).credentials.find(
    (r) => r.path === 3,
  );
  assert.equal(second.objective, 40);
  assert.equal(second.reused.taken, c.taken);
  assert.equal(second.status, "Pending");
  await team("decision", {
    id: e.id,
    message: "Strong reporting skills and attention to detail.",
    status: "Shortlisted",
    ratings: [70, null],
  });
  assert.deepEqual(await team.pdf(e.id), bytes);
  for (const version of ["second", "third"]) {
    await user("document", {
      content: Buffer.from("%PDF-1.4\n" + version + "\n%%EOF").toString(
        "base64",
      ),
    });
  }
  assert.deepEqual(await team.pdf(e.id), bytes);
  assert.equal((await db.query("select id from documents")).length, 2);
  await assert.rejects(ops.pdf(e.id));
  await user("clearDocument");
  assert.equal((await team()).entries[0].hasDocument, false);
  await assert.rejects(team.pdf(e.id));
  await user("withdraw", { id: e.id });
  await assert.rejects(user("withdraw", { id: e.id }));
  await services.scheduled();
  await services.scheduled();
  assert.equal((await user("read")).notices.length, 0);
});
test("Source controls enforce domain, freshness and canonical listing identity", async () => {
  const item = {
    company: "Company",
    city: "Mumbai",
    title: "Developer",
    mode: "Remote",
    url: "https://example.org/jobs/1",
    expires: new Date(Date.now() + 86400000).toISOString(),
  };
  const feed = {
    source: "Partner",
    domain: "example.org",
    permission: "test reference 001",
    items: [item, { ...item, url: item.url + "?utm_source=duplicated" }],
  };
  await assert.rejects(team("import", feed));
  await assert.rejects(ops("import", { ...feed, domain: "other.example.org" }));
  await ops("import", feed);
  assert.equal((await user()).listings.length, 1);
  const track = { id: item.url, status: "Opened" };
  await assert.rejects(team("trackExternal", track));
  await assert.rejects(
    user("trackExternal", { ...track, id: "https://unlisted.example.org" }),
  );
  const opened = await user("trackExternal", track);
  assert.equal(opened.external[0].status, "Opened");
  assert.equal((await team()).external.length, 0);
  await user("trackExternal", {
    ...track,
    status: "Applied",
    followUp: "2030-03-09",
  });
  const repeat = await user("trackExternal", track);
  assert.equal(repeat.external.length, 1);
  assert.equal(repeat.external[0].status, "Applied");
  assert.equal(repeat.external[0].followUp, "2030-03-09");
  assert.equal(repeat.entries.length, opened.entries.length);
  await assert.rejects(
    user("trackExternal", { id: item.url, status: "Bogus" }),
  );
  await ops("unlist", feed);
  assert.equal((await user()).listings.length, 0);
  assert.equal(
    (await user("trackExternal", { ...track, status: "Interview" })).external[0]
      .listing.company,
    item.company,
  );
  assert.equal(
    (await user("trackExternal", { id: item.url, remove: true })).external
      .length,
    0,
  );
});
test("Private rank sharing, explanations, expired access and resolution", async () => {
  const j = (await team("publish", { ...job, title: "Reporting specialist" }))
    .jobs[0];
  const c = (await user()).credentials.find((r) => r.path === 1);
  const e = (await user("apply", { id: j.id, credential: c.id })).entries.find(
    (r) => r.job === j.id,
  );
  await assert.rejects(user("shareRank", { id: e.id, share: true }));
  for (let i = 0; i < 9; i++) {
    const id = "synthetic" + i,
      score = i === 0 ? 95 : 70;
    await db.query(
      "insert into members(id,role,profile) values($1,'candidate','{}')",
      [id],
    );
    await db.query("insert into credentials values($1,$1,$2)", [
      id,
      JSON.stringify({ ...c, id, score }),
    ]);
    await db.query("insert into applications values($1,$1,$2,$3)", [
      id,
      j.id,
      JSON.stringify({ ...e, id, credential: id, scores: [score, null, null] }),
    ]);
  }
  const visible = (
    await user("shareRank", { id: e.id, share: true })
  ).entries.find((r) => r.id === e.id);
  assert.match(visible.sharedRank, /2 of 10/);
  const record = (await user()).credentials.find((r) => r.id === c.id);
  assert.equal(record.dimensions.length, 4);
  assert.equal(record.dimensions[0].count, 10);
  assert.equal(record.average, visible.average);
  assert.equal(record.rank, 2);
  await user("market", { id: c.id, share: false });
  assert.ok(!(await team()).entries.find((r) => r.id === e.id).sharedRank);
  const decision = {
    id: e.id,
    status: "Shortlisted",
    message: "Good reconciliation of daily totals.",
    ratings: [80, null],
  };
  await assert.rejects(team("decision", decision));
  await team("decision", {
    ...decision,
    reasons: {
      synthetic0:
        "Add an example showing how duplicate transactions are reconciled.",
    },
  });
  assert.equal(
    (await team()).entries.find((r) => r.id === "synthetic0").explanations
      .length,
    1,
  );
  await user("review", {
    id: e.id,
    message: "Please check the daily totals on the final page.",
  });
  await db.query(
    "update members set trial='2020-01-01T00:00:00.000Z' where id=$1",
    [employer],
  );
  await db.query("update workspaces set state=state-'until' where member=$1", [
    employer,
  ]);
  await assert.rejects(team("publish", job));
  assert.ok((await user()).jobs.find((r) => r.id === j.id).closed);
  await team("answer", {
    id: e.id,
    message: "We checked the final page and confirmed the totals.",
  });
  assert.ok((await user()).entries.find((r) => r.id === e.id).answered);
});
