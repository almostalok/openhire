import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

export async function journeys(base, origin, inbox) {
  function actor(email) {
    let cookie = "";
    async function call(action, body = {}, denied = false) {
      const res = await fetch(base + "/api/" + action, {
        method: action === "state" ? "GET" : "POST",
        headers: {
          cookie,
          origin,
          "content-type": "application/json",
          "x-open-hire": "web",
        },
        body: action === "state" ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(6000),
      });
      const result = await res.json();
      if (denied) {
        assert.ok(
          [400, 401, 403, 404, 409, 422].includes(res.status),
          action + " returned " + res.status,
        );
        return;
      }
      assert.ok(res.ok, action + " " + res.status + " " + result.message);
      if (res.headers.has("set-cookie"))
        cookie = res.headers.get("set-cookie").split(";")[0];
      return result;
    }
    call.email = email;
    call.reject = (action, body) => call(action, body, true);
    call.entry = async () =>
      (await call("state")).entries.find((e) => e.id === id);
    return call;
  }
  const user = actor("journey@example.org"),
    team = actor("studio@example.org"),
    ops = actor("ops@example.org");
  const password = "only for these tests";
  const profile = {
    name: "Journey Tester",
    skills: "SQL",
    pay: 6,
    years: 1,
    project: "Reporting pipeline with daily sales totals",
  };
  const candidate = { role: "candidate", email: user.email, profile, password };
  const company = {
    role: "employer",
    email: team.email,
    company: "Journey Studio",
    password,
  };
  const job = {
    title: "Reporting Analyst",
    description: "Produce a weekly retail sales dashboard.",
    path: 1,
    city: "Mumbai",
    mode: "Hybrid",
    experience: "0-2 years",
    weights: [40, 35, 25],
    low: 5,
    high: 9,
    intern: false,
    benefits: "Health insurance",
    bonus: 1,
    bond: "None",
  };
  const work = {
    path: 1,
    answers: [11, 5],
    response:
      "Validate dates and remove duplicate sales before reconciling daily totals.",
  };
  const message = "Please check the reconciliation of weekly sales totals.";
  let employer,
    approval,
    credential,
    review,
    vacancy,
    application,
    id,
    round,
    interview,
    time;
  let passed = 0;
  async function step(name, run) {
    try {
      await run();
      passed++;
    } catch (error) {
      throw new Error(name, { cause: error });
    }
  }
  await step("Reject anonymous job posting", async () => {
    await team.reject("publish", job);
  });
  await step("Authenticate the staging reviewer", async () => {
    await ops("login", { email: ops.email, password });
  });
  await step("Register the employer workspace", async () => {
    employer = (await team("register", company)).me.id;
  });
  await step("Verify employer session role", async () => {
    assert.equal((await team("state")).me.role, "employer");
  });
  await step("Block unconfirmed publishing", async () => {
    await team.reject("publish", job);
  });
  await step("Send the employer email code", async () => {
    await team("confirmMail");
  });
  await step("Reject an invalid employer code", async () => {
    await team.reject("confirmMail", { code: "incorrect" });
  });
  await step("Confirm mailbox ownership for employer", async () => {
    assert.ok(
      (await team("confirmMail", { code: inbox.code(team.email) })).workspace
        .emailVerified,
    );
  });
  await step("Prevent publication before company approval", async () => {
    await team.reject("publish", job);
  });
  await step("Submit organization evidence", async () => {
    await team("verification", { proof: "https://example.org/studio" });
  });
  await step("Prevent employer self approval", async () => {
    approval = {
      id: employer,
      approve: true,
      reason: "Reviewed synthetic company evidence",
    };
    await team.reject("verifyTeam", approval);
  });
  await step("Approve the organization as reviewer", async () => {
    await ops("verifyTeam", approval);
  });
  await step("Show approval in employer workspace", async () => {
    assert.ok((await team("state")).workspace.verified);
  });
  await step("Reject an incomplete listing", async () => {
    await team.reject("publish", { title: job.title });
  });
  await step("Publish a role with compensation", async () => {
    vacancy = (await team("publish", job)).jobs[0].id;
    assert.ok(vacancy);
  });
  await step("Expose active jobs to visitors", async () => {
    assert.ok((await user("state")).jobs.some((j) => j.id === vacancy));
  });
  await step("Reject duplicate employer signup", async () => {
    await team.reject("register", company);
  });
  await step("Reject a wrong employer password", async () => {
    await team.reject("login", {
      email: team.email,
      password: "incorrect password",
    });
  });
  await step("Create candidate with approved profile", async () => {
    assert.equal((await user("register", candidate)).me.role, "candidate");
  });
  await step("Block application before email confirmation", async () => {
    await user.reject("apply", { id: vacancy });
  });
  await step("Block unverified document upload", async () => {
    await user.reject("document", { content: "bad" });
  });
  await step("Require confirmation for alert opt in", async () => {
    await user.reject("alerts", { enabled: true });
  });
  await step("Deliver the candidate verification code", async () => {
    await user("confirmMail");
  });
  await step("Enforce verification resend cooldown", async () => {
    await user.reject("confirmMail");
  });
  await step("Verify the candidate mailbox", async () => {
    assert.ok(
      (await user("confirmMail", { code: inbox.code(user.email) })).workspace
        .emailVerified,
    );
  });
  await step("Prevent reuse of a confirmation code", async () => {
    await user.reject("confirmMail", { code: inbox.code(user.email) });
  });
  await step("Keep alerts off after confirmation", async () => {
    assert.ok(!(await user("state")).workspace.emailAlerts);
  });
  await step("Enable candidate email reminders", async () => {
    assert.ok((await user("alerts", { enabled: true })).workspace.emailAlerts);
  });
  await step("Allow withdrawal of reminder consent", async () => {
    assert.ok(
      !(await user("alerts", { enabled: false })).workspace.emailAlerts,
    );
  });
  await step("Save the published vacancy", async () => {
    assert.ok(
      (await user("save", { id: vacancy, saved: true })).saved.includes(
        vacancy,
      ),
    );
  });
  await step("Keep repeat saves idempotent", async () => {
    assert.equal(
      (await user("save", { id: vacancy, saved: true })).saved.length,
      1,
    );
  });
  await step("Remove a saved vacancy", async () => {
    assert.equal((await user("save", { id: vacancy })).saved.length, 0);
  });
  await step("Persist a work sample draft", async () => {
    assert.equal(
      (await user("draft", { text: message })).workspace.draft,
      message,
    );
  });
  await step("Update candidate project evidence", async () => {
    await user("profile", { profile: { ...profile, project: message } });
  });
  await step("Clear drafts on profile approval", async () => {
    assert.ok(!(await user("state")).workspace.draft);
  });
  await step("Record a private practice session", async () => {
    assert.equal((await user("practice", { path: 1 })).practice.length, 1);
  });
  await step("Exclude practice from credentials", async () => {
    assert.equal((await user("state")).credentials.length, 0);
  });
  await step("Submit a Skills Passport assessment", async () => {
    credential = (await user("verifyWork", work)).credentials[0];
    assert.equal(credential.status, "Pending");
  });
  await step("Reject duplicate assessment attempts", async () => {
    await user.reject("verifyWork", work);
  });
  await step("Prevent employer moderation", async () => {
    review = { id: credential.id, rubric: [12, 14, 16], note: message };
    await team.reject("moderate", review);
  });
  await step("Grade work as platform moderator", async () => {
    await ops("moderate", review);
  });
  await step("Combine automated and human scores", async () => {
    assert.equal((await user("state")).credentials[0].score, 82);
  });
  await step("Enable selective market sharing", async () => {
    await user("market", { id: credential.id, share: true });
  });
  await step("Compare rank against seeded career cohort", async () => {
    assert.equal((await user("state")).credentials[0].rank, 2);
  });
  await step("Show career dimension cohort size", async () => {
    assert.equal((await user("state")).credentials[0].dimensions[0].count, 10);
  });
  await step("Upload a synthetic PDF fixture", async () => {
    await user("document", {
      content: Buffer.from("%PDF-1.4\n%%EOF").toString("base64"),
    });
  });
  await step("Apply with a credential and PDF", async () => {
    application = { id: vacancy, credential: credential.id, document: true };
    id = (await user("apply", application)).entries[0].id;
    assert.ok(id);
  });
  await step("Deduplicate application retries", async () => {
    assert.equal((await user("apply", application)).entries.length, 1);
  });
  await step("Carry passport score into job ranking", async () => {
    assert.equal((await user.entry()).score, 82);
  });
  await step("Show initial submitted status", async () => {
    assert.equal((await user.entry()).status, "Submitted");
  });
  await step("Hide candidate name before shortlist", async () => {
    assert.equal((await team.entry()).profile.name, "");
  });
  await step("Hide email during screening", async () => {
    assert.equal((await team.entry()).email, undefined);
  });
  await step("Hide original document before shortlist", async () => {
    assert.equal((await team.entry()).hasDocument, false);
  });
  await step("Keep credential identifiers private", async () => {
    assert.equal((await team.entry()).credential, undefined);
  });
  await step("Exclude unrelated employers from applications", async () => {
    assert.equal(await ops.entry(), undefined);
  });
  await step("Reject premature candidate chat", async () => {
    await user.reject("message", { id, message });
  });
  await step("Send employer progress update", async () => {
    await team("update", { id, message });
  });
  await step("Show progress to the candidate", async () => {
    assert.equal((await user.entry()).update, message);
  });
  await step("Prevent duplicate progress updates", async () => {
    await team.reject("update", { id, message });
  });
  await step("Request correction of assessment evidence", async () => {
    await user("dispute", { id: credential.id, note: message });
  });
  await step("Regrade disputed work", async () => {
    await ops("moderate", { ...review, rubric: [20, 14, 16] });
  });
  await step("Recalculate the active application", async () => {
    assert.equal((await user.entry()).score, 90);
  });
  await step("Preserve the prior score for audit", async () => {
    assert.equal((await user.entry()).changes.at(-1).before[0], 82);
  });
  await step("Require meaningful shortlist feedback", async () => {
    await team.reject("decision", {
      id,
      status: "Shortlisted",
      ratings: [70, null],
      message: "ok",
    });
  });
  await step("Shortlist with structured ratings", async () => {
    await team("decision", {
      id,
      status: "Shortlisted",
      message,
      ratings: [70, null],
    });
  });
  await step("Reveal candidate contact on shortlist", async () => {
    assert.equal((await team.entry()).email, user.email);
  });
  await step("Expose consented PDF after shortlist", async () => {
    assert.ok((await team.entry()).hasDocument);
  });
  await step("Revoke candidate document access", async () => {
    await user("clearDocument");
  });
  await step("Hide revoked file from employer", async () => {
    assert.equal((await team.entry()).hasDocument, false);
  });
  await step("Start candidate conversation", async () => {
    await user("message", { id, message });
  });
  await step("Deliver candidate message to employer", async () => {
    assert.equal((await team.entry()).messages[0].role, "candidate");
  });
  await step("Reply as employer", async () => {
    await team("message", { id, message });
  });
  await step("Show employer reply in candidate inbox", async () => {
    assert.equal((await user.entry()).messages.at(-1).role, "employer");
  });
  await step("Open decision review request", async () => {
    await user("review", { id, message });
  });
  await step("Confirm review deadline exists", async () => {
    assert.ok((await team.entry()).reviewDue);
  });
  await step("Resolve candidate feedback request", async () => {
    await team("answer", { id, message });
  });
  await step("Show review resolution timestamp", async () => {
    assert.ok((await user.entry()).answered);
  });
  await step("Invite candidate to assignment", async () => {
    await team("invite", {
      id,
      kind: "Assignment",
      message,
      questions: ["Which checks would you automate?"],
    });
    round = (await user.entry()).stages.at(-1).id;
  });
  await step("Reject employer submission on behalf of candidate", async () => {
    await team.reject("complete", { id, stage: round, message });
  });
  await step("Submit candidate assignment", async () => {
    await user.reject("complete", { id, stage: round, message });
    await user("complete", {
      id,
      stage: round,
      message,
      answers: ["Validate the daily totals."],
    });
    assert.equal(
      (await team.entry()).stages.at(-1).answers[0],
      "Validate the daily totals.",
    );
  });
  await step("Set a feedback deadline for assignment", async () => {
    assert.ok((await team.entry()).stages.at(-1).due);
  });
  await step("Advance after assignment review", async () => {
    await team("evaluate", { id, stage: round, message, outcome: "Advance" });
  });
  await step("Request assignment review", async () => {
    await user("stageReview", { id, stage: round, message });
  });
  await step("Respond to assignment appeal", async () => {
    await team("stageAnswer", { id, stage: round, message });
  });
  await step("Show stage appeal resolution", async () => {
    assert.ok((await user.entry()).stages.at(-1).answered);
  });
  await step("Schedule an interview", async () => {
    await team("invite", {
      id,
      stage: round,
      kind: "Interview",
      time: new Date(Date.now() + 86400000).toISOString(),
      message,
    });
    interview = (await user.entry()).stages.at(-1).id;
  });
  await step("Request a new interview time", async () => {
    await user("reschedule", { id, stage: interview, message });
  });
  await step("Record the rescheduling reason", async () => {
    assert.equal((await team.entry()).stages.at(-1).submission, message);
  });
  await step("Replace the interview appointment", async () => {
    time = Date.now() + 2500;
    await team("invite", {
      id,
      stage: interview,
      kind: "Interview",
      message,
      time: new Date(time).toISOString(),
    });
  });
  await step("Reject stale interview acceptance", async () => {
    await user.reject("accept", { id, stage: interview });
  });
  await step("Accept rescheduled interview", async () => {
    interview = (await user.entry()).stages.at(-1).id;
    await user("accept", { id, stage: interview });
  });
  await step("Prevent duplicate acceptance", async () => {
    await user.reject("accept", { id, stage: interview });
  });
  await step("Complete the confirmed interview", async () => {
    await delay(Math.max(0, time - Date.now() + 100));
    await team("complete", { id, stage: interview });
  });
  await step("Issue an explained offer", async () => {
    await team("evaluate", { id, stage: interview, message, outcome: "Offer" });
  });
  await step("Show final offer to candidate", async () => {
    assert.equal((await user.entry()).stages.at(-1).outcome, "Offer");
  });
  await step("Read candidate notifications", async () => {
    assert.equal((await user("read")).notices.length, 0);
  });
  await step("End the candidate session", async () => {
    assert.equal((await user("logout")).me, null);
  });
  await step("Restore candidate application after login", async () => {
    assert.equal((await user("login", candidate)).entries[0].id, id);
  });
  await step(
    "Retain a private replacement PDF for the restore drill",
    async () => {
      await user("document", {
        content: Buffer.from(
          "%PDF-1.4\n% synthetic restore fixture\n%%EOF",
        ).toString("base64"),
      });
      assert.equal((await team.entry()).hasDocument, false);
    },
  );
  await step("End employer access on sign out", async () => {
    assert.equal((await team("logout")).me, null);
  });
  await step(
    "Publish a synthetic external vacancy for browser checks",
    async () => {
      await ops("import", {
        source: "Fixture portal",
        domain: "example.org",
        permission: "Synthetic browser fixture",
        items: [
          {
            title: "External Analyst",
            jobType: "Internship",
            experience: "0–2 years",
            field: "Data analytics",
            city: "Pune",
            company: "Example Studio",
            mode: "Remote",
            url: "https://example.org/opening",
            expires: new Date(Date.now() + 86400000).toISOString(),
          },
        ],
      });
    },
  );
  console.log("Staging journey checks passed:", passed);
}
