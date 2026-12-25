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
