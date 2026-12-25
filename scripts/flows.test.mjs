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
