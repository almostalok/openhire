import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  grade,
  historyFor,
  openForIntake,
  validWeights,
  validUntil,
  standing,
  day,
} from "../dist/shared/catalog.js";
let child;
const base = "http://127.0.0.1:3387/api/";
before(async () => {
  child = spawn(process.execPath, ["dist/api/main.js"], {
    env: {
      ...process.env,
      PORT: 3387,
      DATABASE_URL: "",
      OH_DEMO: 1,
      OH_DATA: "memory://",
      OH_AI: "off",
      OH_PUBLIC_DEPLOYMENT: "0",
      OH_SMTP_URL: "",
      OH_AUTHORIZED_FEEDS: "[]",
      OH_REQUIRE_VERIFICATION: "0",
      STRIPE_SECRET_KEY: "",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error("Server startup timed out")),
      90000,
    );
    child.stdout.on("data", (v) => {
      if (v.toString().includes("ready at")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.once("exit", () => {
      clearTimeout(timer);
      reject(Error("Startup failed"));
    });
  });
});
after(() => {
  child?.kill();
});
test("Readiness checks the database, and repeated confirmation requests are throttled", async () => {
  assert.deepEqual(await (await fetch(base + "../health/ready")).json(), {
    ready: true,
  });
  for (let i = 0; i < 20; i++) await client()("confirmMail", {}, 401);
  await client()("confirmMail", {}, 429);
});
test("Coaching is candidate-only and private practice cannot change a score or an application", async () => {
  const user = client(),
    team = client();
  const question = { mode: "chat", question: "What should I learn next?" };
  await user("coach", question, 401);
  const p = {
    name: "Fictional Candidate",
    years: 0,
    pay: 0,
    skills: "SQL",
    project: "Wrote a weekly sales query.",
  };
  const start = await user("register", {
    role: "candidate",
    profile: p,
    email: "private@example.org",
    password: "fictional candidate",
  });
  const local = await user("coach", question);
  assert.match(local.answer, /Spreadsheets/);
  assert.equal(local.source, "Local");
  assert.match(
    (await user("coach", { ...question, question: "Why was I rejected?" }))
      .answer,
    /no recorded/,
  );
  assert.equal(
    (await user("coach", { ...question, cloud: true })).fallback,
    true,
  );
  await user(
    "coach",
    { ...question, cloud: true, question: "My number is 9876543210" },
    400,
  );
  for (let turn = 0; turn < 3; turn++)
    await user("coach", {
      turn,
      mode: "interview",
      question: "I built a spreadsheet and tested totals.",
    });
  const end = await user("practice", { path: 1 });
  assert.equal(end.practice.length, 1);
  assert.deepEqual(end.results, start.results);
  assert.deepEqual(end.entries, start.entries);
  assert.deepEqual(end.stats, start.stats);
  assert.deepEqual(end.me.profile, start.me.profile);
  const recruiter = await team("demo", { role: "employer" });
  assert.deepEqual(recruiter.practice, []);
  await team("coach", question, 403);
});
function client() {
  let cookie = "";
  return async (
    action = "state",
    body = {},
    status = action === "state" ? 200 : 201,
  ) => {
    const res = await fetch(base + action, {
      method: action === "state" ? "GET" : "POST",
      headers: {
        cookie,
        "content-type": "application/json",
        "x-open-hire": "web",
      },
      body: action === "state" ? undefined : JSON.stringify(body),
    });
    const data = await res.json();
    assert.equal(res.status, status, JSON.stringify(data.message));
    if (res.headers.has("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    return data;
  };
}
test("Missing evidence, permitted weights and cohort boundaries", () => {
  assert.deepEqual(grade([90, null, null], [40, 35, 25]), {
    score: 90,
    coverage: 40,
  });
  assert.deepEqual(grade([null, null, null], [40, 35, 25]), {
    score: null,
    coverage: 0,
  });
  assert(validWeights([50, 30, 20]));
  assert(!validWeights([51, 30, 19]));
  assert.match(standing(1, 9), /Waiting/);
  assert.match(standing(1, 10), /Provisional/);
  assert.equal(
    validUntil("2024-02-29T12:00:00Z").toISOString(),
    "2025-02-28T12:00:00.000Z",
  );
});
test("Private preferences put relevant openings first without excluding roles", async () => {
  const { sortRoles } = await import("../dist/shared/catalog.js");
  const all = [
    { id: "1", path: 1 },
    { id: "2", path: 0, mode: "Remote", intern: false },
    { id: "3", path: 0, mode: "Hybrid", intern: false },
  ];
  const prefs = { path: 0, mode: "Hybrid", kind: "Full-time" };
  assert.deepEqual(
    sortRoles(all, prefs).map((j) => j.id),
    ["3", "2", "1"],
  );
  assert.deepEqual(
    sortRoles(all, prefs, ["3"]).map((j) => j.id),
    ["2", "1", "3"],
  );
});
test("Separate 90-day response measures, threshold, expiry and role weights", () => {
  const now = Date.now(),
    at = (d) => new Date(now + d * day).toISOString();
  const cases = Array.from({ length: 19 }, () => ({
    due: at(-1),
    responded: at(-2),
  }));
  assert.equal(historyFor(cases, now).communication.percent, null);
  cases.push(
    { due: at(-2), updated: at(-3), responded: at(-1) },
    { due: at(-91) },
    { due: at(1) },
  );
  const h = historyFor(cases, now);
  assert.deepEqual(h.communication, { total: 20, timely: 20, percent: 100 });
  assert.equal(h.decision.percent, 95);
  assert.equal(h.feedback.percent, 100);
  assert.equal(
    historyFor([{ due: at(-99), reviewDue: at(-1), answered: at(-2) }], now)
      .decision.timely,
    1,
  );
  assert.equal(openForIntake(at(0), false, now), false);
  assert.equal(openForIntake(at(1), false, now), true);
  assert.equal(grade([90, 70], [60, 40]).score, 82);
  assert.equal(grade([90, 70], [50, 50]).score, 80);
});
test("Demo sees synthetic jobs and private standing", async () => {
  const demo = client();
  const m = await demo("demo", { role: "candidate" });
  assert.equal(m.stats[0].count, 13);
  assert.equal(m.stats[0].average, 78);
  assert.equal(m.entries[0].coverage, 100);
  assert.equal(m.entries[0].score, 84);
  assert.equal(m.entries[0].skillRanks[0].average, 78);
  assert.ok(m.entries[0].skillRanks.every((s) => s.rank > 0 && s.count === 13));
  const state = await demo("apply", { id: "sample-0", share: true });
  assert.equal(state.entries.find((e) => e.job === "sample-0").rank, 4);
  assert.equal(state.jobs.length, 8);
  const role = state.entries.find((e) => e.job === "sample-0");
  assert.equal(role.average, 78);
  assert.equal(role.skillRanks[0].average, 78);
  assert.equal(role.skillRanks[1].average, undefined);
  const withheld = await demo("apply", { id: "sample-1" });
  assert.equal(withheld.entries.find((e) => e.job === "sample-1").score, null);
  assert.equal(
    withheld.entries.find((e) => e.job === "sample-1").average,
    undefined,
  );
});
