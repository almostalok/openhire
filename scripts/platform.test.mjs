import "reflect-metadata";
import { createRequire } from "node:module";
const mailer = createRequire(import.meta.url)("nodemailer").default;
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import db from "../dist/api/db.js";
import routes from "../dist/api/routes.js";
import services from "../dist/api/services.js";
Object.assign(process.env, {
  OH_DATA: "memory://",
  DATABASE_URL: "",
  OH_DEMO: "0",
  OH_VALIDATED_PATHS: "1",
  OH_SMTP_URL: "",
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
  await ops("unlist", feed);
  assert.equal((await user()).listings.length, 0);
});
