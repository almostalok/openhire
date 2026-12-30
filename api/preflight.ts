import { Client } from "pg";
import nodemailer from "nodemailer";
import { validateEnvironment } from "./db";

// Run inside the candidate production image before routing traffic.
// Do not log connection strings, provider errors, or operator identities.
async function preflight() {
  const env = process.env;
  if (env.NODE_ENV !== "production") throw Error();
  validateEnvironment();
  const host = new URL(env.OH_PUBLIC_URL!).hostname;
  if (
    /^(localhost|127\.0\.0\.1|\[::1\])$|(^|\.)(invalid|test|example\.(com|org|net))$/i.test(
      host,
    )
  )
    throw Error();
  console.log("Public configuration accepted");
  const reviewerIds = (env.OH_VERIFICATION_IDS || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  if (!reviewerIds.length) throw Error();
  const db = new Client({
    connectionString: env.DATABASE_URL,
    connectionTimeoutMillis: 6000,
    statement_timeout: 8000,
  });
  await db.connect();
  try {
    const result = await db.query(
      "select count(*) as n from members m join workspaces w on m.id=w.member where m.id=any($1::text[]) and not m.demo and w.state->>'emailVerified'='true' and not exists(select 1 from members where demo)",
      [reviewerIds],
    );
    if (Number(result.rows[0].n) !== new Set(reviewerIds).size) throw Error();
    console.log(
      "Production database and confirmed verification operators checked",
    );
  } finally {
    await db.end();
  }
  const transport = nodemailer.createTransport(env.OH_SMTP_URL!);
  try {
    await transport.verify();
    console.log("SMTP connection verified. Check delivery separately.");
  } finally {
    transport.close();
  }
  const response = await fetch(env.OH_PUBLIC_URL + "/health/ready", {
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok || (await response.json()).ready !== true) throw Error();
  console.log("HTTPS readiness verified");
}

preflight().catch(() => {
  console.error(
    "Production preflight failed. Check the next dependency after the last successful check.",
  );
  process.exitCode = 1;
});
