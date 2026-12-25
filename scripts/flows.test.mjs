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
test("Onboard, publish, assess, apply twice, review blind, shortlist, appeal, answer", async () => {
  const team = client(),
    candidate = client(),
    stranger = client();
  const auth = { email: "ash@example.org", password: "test only credential" };
  await team("register", {
    ...auth,
    email: "team@example.org",
    role: "employer",
    company: "Studio",
    recruiter: { lead: "Mira", position: "Engineering lead" },
  });
  await stranger("register", {
    ...auth,
    email: "other@example.org",
    role: "employer",
    company: "Other",
  });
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
  await team("publish", { ...job, weights: [60, 20, 20] }, 400);
  const {
    jobs: [{ id }],
  } = await team("publish", job);
  assert.equal((await candidate()).jobs.find((j) => j.id === id).lead, "Mira");
  const profile = {
    name: "Private Person",
    pay: 6.25,
    preferences: { path: 1, mode: "Remote", kind: "Both" },
    skills: "SQL, Excel",
    years: 1,
    project: "Built a dashboard to track travel costs.",
  };
  await candidate("register", { ...auth, profile, role: "candidate" });
  await candidate("logout");
  assert.equal((await candidate()).me, null);
  assert.deepEqual(
    (await candidate("login", auth)).me.profile.preferences,
    profile.preferences,
  );
  await candidate("apply", { id: "sample-0" }, 403);
  await candidate("publish", job, 400);
  await candidate("assess", { path: 1, answers: [1, 0, 2] });
  await candidate("assess", { path: 1, answers: [1, 0, 2] }, 403);
  assert.deepEqual((await candidate("save", { id, saved: true })).saved, [id]);
  await Promise.all([
    candidate("apply", { id, share: true }),
    candidate("apply", { id, share: true }),
  ]);
  const { entries } = await team();
  assert.equal(entries.length, 1);
  const [e] = entries;
  assert.equal(e.score, 100);
  assert.equal(e.coverage, 40);
  assert.equal(e.match, "Within budget");
  assert.equal(e.rank, 0);
  assert.equal(e.profile.name, "");
  assert(!("email" in e));
  assert(!("pay" in e.profile));
  assert(!("preferences" in e.profile));
  assert(Math.abs(Date.parse(e.due) - Date.parse(e.created) - 7 * day) < 1000);
  const decision = {
    id: e.id,
    message: "Solid SQL evidence. Add tests for missing values.",
    status: "Shortlisted",
    ratings: [70, null],
  };
  await stranger("decision", decision, 403);
  const chat = { id: e.id, message: "When can we meet?" };
  await candidate("message", chat, 403);
  await team("decision", { ...decision, message: "" }, 400);
  const {
    entries: [visible],
  } = await team("decision", decision);
  assert.equal(visible.email, auth.email);
  await candidate("message", chat);
  assert.equal((await team()).entries[0].messages[0].text, chat.message);
  await stranger("message", chat, 403);
  assert(!("pay" in visible.profile));
  assert(!("preferences" in visible.profile));
  await team("decision", decision, 403);
  assert.equal((await candidate()).entries[0].note, decision.message);
  await candidate("review", {
    id: e.id,
    message: "Please recheck the spreadsheet tab in my project.",
  });
  const message =
    "Reviewed the extra worksheet. The corrected score reflects the pivot table.";
  const correction = {
    id: e.id,
    message,
    correct: true,
    status: "Shortlisted",
    ratings: [95, 85],
  };
  await stranger("answer", correction, 403);
  await team("answer", correction);
  await team("answer", correction, 403);
  assert.equal((await candidate()).entries[0].answer, message);
  const corrected = (await candidate()).entries[0];
  assert.deepEqual(corrected.original.scores, [100, 70, null]);
  assert.deepEqual(corrected.scores, [100, 95, 85]);
  const change = {
    id,
    revision: 0,
    weights: [30, 35, 35],
    reason: "We now put greater weight on data visualization.",
  };
  await stranger("revise", change, 403);
  await team("revise", change);
  await team("revise", change, 403);
  const revised = (await candidate()).entries[0];
  assert.equal(revised.score, 93);
  assert.equal(revised.due, e.due);
  assert.deepEqual(revised.original.weights, [40, 35, 25]);
  const other = client();
  await other("register", {
    ...auth,
    email: "new@example.org",
    role: "candidate",
    profile,
  });
  await other("assess", { path: 1, answers: [1, 0, 2] });
  await other("apply", { id, revision: 0 }, 403);
  const next = (await other("apply", { id, revision: 1 })).entries[0];
  assert.equal(next.score, null);
  await team("update", {
    id: next.id,
    message: "Your review is scheduled for tomorrow.",
  });
  assert.equal((await other()).entries[0].due, next.due);
  assert.equal(
    (await other()).entries[0].update,
    "Your review is scheduled for tomorrow.",
  );
});
test("Interview confirmation, rescheduling, submitted work and stage decision", async () => {
  const team = client(),
    candidate = client();
  await team("demo", { role: "employer" });
  const model = await candidate("demo", { role: "candidate" });
  const id = model.entries.find((e) => e.status === "Shortlisted").id;
  const invitation = {
    id,
    kind: "Interview",
    message: "Discuss how you built a reading list.",
    time: new Date(Date.now() + day).toISOString(),
  };
  await candidate("invite", invitation, 403);
  await team("invite", invitation);
  const stage = (await candidate()).entries.find((e) => e.id === id).stages[0]
    .id;
  await candidate("accept", { id, stage });
  await team("complete", { id, stage }, 403);
  await candidate("reschedule", {
    id,
    stage,
    message: "Please schedule this next Thursday.",
  });
  await team("invite", { ...invitation, kind: "Assignment", stage });
  const task = (await candidate()).entries.find((e) => e.id === id).stages[1];
  const submission = {
    id,
    stage: task.id,
    message: "My proposed solution uses a local cache.",
  };
  await team("complete", submission, 403);
  await candidate("complete", submission);
  await candidate("complete", submission, 403);
  const submitted = (await team()).entries.find((e) => e.id === id).stages[1];
  assert.equal(
    Date.parse(submitted.due) - Date.parse(submitted.completed),
    5 * day,
  );
  const feedback = {
    ...submission,
    outcome: "Offer",
    message: "Strong solution with clear caching tradeoffs.",
  };
  await candidate("evaluate", feedback, 403);
  const higher = (await team()).entries.filter(
    (e) =>
      e.job === "sample-5" &&
      e.rank > 0 &&
      e.rank < model.entries.find((a) => a.id === id).rank,
  );
  assert.ok(higher.length);
  await team("evaluate", feedback, 400);
  await team("evaluate", {
    ...feedback,
    reasons: Object.fromEntries(
      higher.map((e) => [
        e.id,
        "The work sample needs a clearer explanation of cache expiry.",
      ]),
    ),
  });
  assert.ok(
    (await team()).entries.find((e) => e.id === higher[0].id).explanations
      .length,
  );
  await team("invite", { ...invitation, stage: task.id }, 403);
  const after = await candidate();
  assert.equal(
    after.entries.find((e) => e.id === id).stages[1].feedback,
    feedback.message,
  );
  assert.deepEqual(after.stats, model.stats);
  const appeal = {
    id,
    stage: task.id,
    message: "The final paragraph discusses cache expiry.",
  };
  await team("stageReview", appeal, 403);
  await candidate("stageReview", appeal);
  await candidate("stageReview", appeal, 403);
  await candidate("stageAnswer", appeal, 403);
  await team("stageAnswer", {
    ...appeal,
    message: "We confirmed the expiry setting in the final paragraph.",
  });
  const reviewed = (await candidate()).entries.find((e) => e.id === id)
    .stages[1];
  assert.equal(reviewed.feedback, feedback.message);
  assert.ok(reviewed.answered && reviewed.reviewDue);
});
