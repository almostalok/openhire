import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mailbox } from "./staging-mail.mjs";
import { journeys } from "./journeys.mjs";
import pg from "pg";

export async function smoke(database) {
  const origin = "https://staging.example.org";
  const db = new pg.Client({ connectionString: database });
  await db.connect();
  let reviewer;
  try {
    reviewer = (
      await db.query("select id from members where email='ops@example.org'")
    ).rows[0].id;
  } finally {
    await db.end();
  }
  const inbox = await mailbox();
  const child = spawn(process.execPath, ["dist/api/main.js"], {
    env: {
      SystemRoot: process.env.SystemRoot || "",
      PATH: process.env.PATH,
      DATABASE_URL: database,
      NODE_ENV: "production",
      PORT: "0",
      OH_WORKER: "external",
      OH_PUBLIC_DEPLOYMENT: "1",
      OH_DEMO: "0",
      OH_REQUIRE_VERIFICATION: "1",
      OH_PUBLIC_URL: origin,
      OH_AI: "off",
      OH_SMTP_URL: inbox.url,
      OH_VERIFICATION_IDS: reviewer,
      OH_SOURCE_IDS: reviewer,
      OH_ASSESSMENT_IDS: reviewer,
      OH_VALIDATED_PATHS: "1",
      OH_MAIL_FROM: "test@example.invalid",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const exited = once(child, "exit");
  let timer;
  try {
    const base = await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error("Startup timed out")), 20000);
      exited.then(() => reject(Error("Startup failed")), reject);
      let output = "";
      child.stdout.on("data", (chunk) => {
        output += chunk;
        const match = output.match(
          /Open Hire ready at (http:\/\/127\.0\.0\.1:\d+)\s/,
        );
        if (match) resolve(match[1]);
      });
    });
    const get = (path) =>
      fetch(base + path, { signal: AbortSignal.timeout(5000) });
    const post = (action, body, cookie = "", source = origin) =>
      fetch(base + "/api/" + action, {
        method: "POST",
        signal: AbortSignal.timeout(5000),
        headers: {
          origin: source,
          cookie,
          "content-type": "application/json",
          "x-open-hire": "web",
        },
        body: JSON.stringify(body),
      });
    assert.equal((await (await get("/health/ready")).json()).ready, true);
    const account = {
      role: "employer",
      company: "Smoke test",
      email: "smoke@example.org",
      password: "synthetic test only",
    };
    assert.equal(
      (await post("register", account, "", "https://other.example.org")).status,
      403,
    );
    assert.equal((await post("demo", {})).status, 401);
    const signup = await post("register", account);
    assert.equal(signup.status, 201);
    const session = signup.headers.get("set-cookie");
    assert.match(session, /HttpOnly/i);
    assert.match(session, /Secure/i);
    assert.equal((await signup.json()).sampleSharing, false);
    const blocked = await post("publish", {}, session.split(";")[0]);
    assert.equal(blocked.status, 403);
    assert.match((await blocked.json()).message, /Confirm your email/);
    const times = [];
    await Promise.all(
      Array.from({ length: 8 }, async () => {
        for (let i = 0; i < 15; i++) {
          const start = performance.now();
          const res = await get("/api/state");
          assert.equal(res.status, 200);
          assert.equal(res.headers.get("cache-control"), "no-store");
          assert.ok(Array.isArray((await res.json()).jobs));
          times.push(performance.now() - start);
        }
      }),
    );
    console.log(
      "Public smoke passed, 120 anonymous reads, p95 ms",
      Math.ceil(times.sort((a, b) => a - b)[113]),
    );
    await journeys(base, origin, inbox);
    if (process.env.OH_BROWSER_CHECKS === "1") {
      const { browserChecks } = await import("./browser-staging.mjs");
      await browserChecks(base, origin);
    }
    if (process.argv.includes("--preview")) {
      const { preview } = await import("./preview.mjs");
      await preview(base, origin, exited);
    }
  } finally {
    inbox.close();
    clearTimeout(timer);
    child.kill();
    await exited;
  }
}
