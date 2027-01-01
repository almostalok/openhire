import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { mkdirSync } from "node:fs";
import { seedJobs, seedPeople } from "./seed";
export type Query = (sql: string, args?: any[]) => Promise<any[]>;
export let query: Query;
export let transact: <T>(fn: (q: Query) => Promise<T>) => Promise<T>;
export let closeDb: () => Promise<void>;
export function validateEnvironment() {
  if (process.env.RENDER === "true" && !process.env.OH_PUBLIC_URL)
    process.env.OH_PUBLIC_URL = process.env.RENDER_EXTERNAL_URL || "";
  if (
    process.env.OH_FREE_PILOT === "1" &&
    (process.env.OH_PUBLIC_DEPLOYMENT !== "1" ||
      !process.env.OH_PILOT_EMAILS?.trim() ||
      process.env.OH_AI !== "off" ||
      process.env.STRIPE_SECRET_KEY ||
      !process.env.OH_BREVO_KEY?.trim() ||
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(process.env.OH_MAIL_FROM || ""))
  )
    throw Error(
      "Free pilot requires public mode, invited emails, a Brevo sender, disabled external AI and no Stripe key.",
    );
  if (
    process.env.NODE_ENV === "production" &&
    process.env.OH_PUBLIC_DEPLOYMENT !== "1"
  )
    throw Error("Production requires OH_PUBLIC_DEPLOYMENT=1.");
  if (
    process.env.OH_PUBLIC_DEPLOYMENT === "1" &&
    (!process.env.DATABASE_URL ||
      !URL.canParse(process.env.DATABASE_URL) ||
      !["postgres:", "postgresql:"].includes(
        new URL(process.env.DATABASE_URL).protocol,
      ) ||
      process.env.OH_DEMO !== "0" ||
      process.env.OH_REQUIRE_VERIFICATION !== "1" ||
      (!process.env.OH_BREVO_KEY?.trim() &&
        (!process.env.OH_SMTP_URL ||
          !URL.canParse(process.env.OH_SMTP_URL) ||
          !["smtp:", "smtps:"].includes(
            new URL(process.env.OH_SMTP_URL).protocol,
          ))) ||
      !process.env.OH_MAIL_FROM ||
      !process.env.OH_PUBLIC_URL?.startsWith("https://") ||
      !URL.canParse(process.env.OH_PUBLIC_URL) ||
      new URL(process.env.OH_PUBLIC_URL).origin !== process.env.OH_PUBLIC_URL)
  )
    throw Error(
      "Public mode needs dedicated PostgreSQL, email delivery, HTTPS origin, disabled demos and required employer verification.",
    );
}
export async function connect() {
  validateEnvironment();
  if (process.env.DATABASE_URL) {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 5000,
      statement_timeout: 15000,
      idle_in_transaction_session_timeout: 30000,
    });
    pool.on("error", () => console.error("Idle database connection lost"));
    query = async (sql, args) => (await pool.query(sql, args)).rows;
    transact = async (fn) => {
      const c = await pool.connect();
      try {
        await c.query("BEGIN");
        const res = await fn(async (s, a) => (await c.query(s, a)).rows);
        await c.query("COMMIT");
        return res;
      } catch (e) {
        await c.query("ROLLBACK");
        throw e;
      } finally {
        c.release();
      }
    };
    closeDb = () => pool.end();
  } else {
    const dir = process.env.OH_DATA || ".data/pg";
    if (dir !== "memory://") mkdirSync(dir, { recursive: true });
    const db = new PGlite(dir);
    await db.waitReady;
    query = async (sql, args) => (await db.query(sql, args)).rows;
    transact = (fn) =>
      db.transaction(async (t) =>
        fn(async (s, a) => (await t.query(s, a)).rows),
      );
    closeDb = () => db.close();
  }
  for (const sql of [
    "CREATE TABLE IF NOT EXISTS recovery_codes(member text primary key,digest text,sent timestamptz default now(),attempts integer default 0)",
    "CREATE TABLE IF NOT EXISTS members(id text primary key,email text unique,secret text,role text,company text,trial text,profile jsonb, demo boolean default false)",
    "CREATE TABLE IF NOT EXISTS sessions(id text primary key, member text references members(id), expires timestamptz)",
    "CREATE TABLE IF NOT EXISTS auth_limits(bucket text primary key, hits int not null, expires timestamptz not null)",
    "CREATE INDEX IF NOT EXISTS auth_limit_expiry ON auth_limits(expires)",
    "CREATE TABLE IF NOT EXISTS practice(id bigserial primary key,member text references members(id),path integer,completed text)",
    "CREATE TABLE IF NOT EXISTS jobs(id text primary key, owner text references members(id), job jsonb)",
    "CREATE TABLE IF NOT EXISTS saved(member text references members(id), job text references jobs(id),primary key(member,job))",
    "CREATE TABLE IF NOT EXISTS attempts(member text references members(id),path integer,score integer,taken text,primary key(member,path,taken))",
    "CREATE TABLE IF NOT EXISTS applications(id text primary key, member text references members(id), job text references jobs(id), data jsonb, unique(member,job))",
    "CREATE TABLE IF NOT EXISTS events(id bigserial primary key,member text,kind text,record text,created timestamptz default now(),details jsonb)",
    "CREATE TABLE IF NOT EXISTS workspaces(member text primary key references members(id),state jsonb not null)",
    "CREATE TABLE IF NOT EXISTS mail_codes(member text primary key references members(id), digest text, sent timestamptz default now(), attempts integer default 0)",
    "CREATE TABLE IF NOT EXISTS credentials(id text primary key, member text references members(id),data jsonb not null)",
    "CREATE TABLE IF NOT EXISTS listings(id text primary key,source text,data jsonb not null)",
    "CREATE TABLE IF NOT EXISTS external_tracking(member text references members(id) on delete cascade, listing text, data jsonb not null, primary key(member,listing))",
    "CREATE TABLE IF NOT EXISTS receipts(id text primary key,member text,created timestamptz default now())",
    "CREATE TABLE IF NOT EXISTS notices(id text primary key,member text references members(id),kind text,created timestamptz default now(),seen boolean default false,tries integer default 0,state text default 'waiting',retry timestamptz default now())",
    "CREATE TABLE IF NOT EXISTS documents(id text primary key,member text references members(id),name text,content bytea,created timestamptz default now())",
    "CREATE INDEX IF NOT EXISTS application_job ON applications(job)",
    "CREATE INDEX IF NOT EXISTS credential_owner ON credentials(member)",
    "CREATE INDEX IF NOT EXISTS member_notices ON notices(member,created)",
    "CREATE INDEX IF NOT EXISTS document_owner ON documents(member,created desc)",
  ])
    await query(sql);
  if (
    process.env.OH_PUBLIC_DEPLOYMENT === "1" &&
    (await query("select 1 from members where demo limit 1")).length
  )
    throw Error("Public mode refuses databases containing demo accounts.");
  if (process.env.OH_DEMO !== "0") {
    await query(
      "insert into members(id,email,role,company,demo,profile) values ('demo','team@example.invalid','employer','Studio',true,'{}') on conflict do nothing",
    );
    for (const job of seedJobs())
      await query(
        "insert into jobs values ($1,'demo',$2) on conflict do nothing",
        [job.id, JSON.stringify(job)],
      );
    await seedPeople(query);
  }
}
