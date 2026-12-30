import pg from "pg";
import { smoke } from "./public-smoke.mjs";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
const url = new URL(process.env.OH_TEST_PG_ADMIN);
if (
  !["localhost", "127.0.0.1"].includes(url.hostname) ||
  url.search ||
  url.pathname !== "/postgres"
)
  throw Error("Use a local test cluster only.");
const name = "oh_test_" + randomBytes(10).toString("hex");
const client = new pg.Client({ connectionString: url.href });
await client.connect();
try {
  await client.query("create database " + name);
  url.pathname = "/" + name;
  try {
    execFileSync(process.execPath, ["--test", "scripts/platform.test.mjs"], {
      stdio: "inherit",
      env: { ...process.env, OH_DISPOSABLE_TEST_PG: url.href },
    });
    await smoke(url.href);
    if (process.env.OH_RESTORE_DRILL === "1") {
      const restored = name + "_restore";
      await client.query("create database " + restored);
      try {
        const env = {
          ...process.env,
          PGHOST: url.hostname,
          PGPORT: url.port,
          PGUSER: decodeURIComponent(url.username),
          PGPASSWORD: decodeURIComponent(url.password),
        };
        const archive = execFileSync("pg_dump", ["-Fc", name], { env });
        execFileSync("pg_restore", ["--exit-on-error", "-d", restored], {
          env,
          input: archive,
        });
        const counts = (db) =>
          execFileSync(
            "psql",
            [
              "-XAt",
              "-d",
              db,
              "-c",
              "select (select count(*) from applications),(select count(*) from documents),(select count(*) from events),(select count(*) from members),(select count(*) from applications where data->>'answered' is not null)",
            ],
            { env, encoding: "utf8" },
          );
        const result = counts(restored).trim();
        const restoredUrl = new URL(url);
        restoredUrl.pathname = "/" + restored;
        const copy = new pg.Client({ connectionString: restoredUrl.href });
        await copy.connect();
        try {
          const { rows } = await copy.query(
            "select content from documents join members on members.id=documents.member where email=$1",
            ["journey@example.org"],
          );
          if (
            rows.length !== 1 ||
            !rows[0].content.equals(
              Buffer.from("%PDF-1.4\n% synthetic restore fixture\n%%EOF"),
            )
          )
            throw Error("Restored private PDF differs from the uploaded bytes");
        } finally {
          await copy.end();
        }
        if (
          counts(name).trim() !== result ||
          !(Number(result.split("|")[4]) > 0)
        )
          throw Error("Restore mismatch or missing appeal");
        console.log("Restore counts matched", result);
      } finally {
        await client.query("drop database " + restored);
      }
    }
  } finally {
    await client.query("drop database " + name);
  }
} finally {
  await client.end();
}
