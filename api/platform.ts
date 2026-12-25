import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  compareScores,
  Me,
  day,
  Job,
  Entry,
  validUntil,
  grade,
  skillSets,
} from "../shared/catalog";
import {
  Credential,
  reusable,
  assessmentVersion,
  Workspace,
  active,
  draftDeadline,
  tiers,
  Listing,
} from "../shared/platform";
import { privateLine } from "../shared/portfolio";
import { Query, query } from "./db";
export const now = () => new Date().toISOString();
export function check(
  condition: unknown,
  reason = "Action unavailable.",
): asserts condition {
  if (!condition) throw new ForbiddenException(reason);
}
export function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new BadRequestException(r.error.issues[0].message);
  return r.data;
}
const note = z.string().trim().min(12).max(1000);
const short = z.string().trim().min(1).max(140);
export const plan = z.enum(["Starter", "Growth", "Scale"]);
export function scopes(me: Me) {
  return me.demo
    ? []
    : ["assessment", "verification", "billing", "source", "support"].filter(
        (s) =>
          (process.env["OH_" + s.toUpperCase() + "_IDS"] || "")
            .split(",")
            .map((v) => v.trim())
            .includes(me.id),
      );
}
export async function workspace(
  q: Query,
  id: string,
  lock = false,
): Promise<Workspace> {
  if (lock)
    await q("insert into workspaces values ($1,'{}') on conflict do nothing", [
      id,
    ]);
  return (
    (
      await q(
        "select state from workspaces where member=$1" +
          (lock ? " for update" : ""),
        [id],
      )
    )[0]?.state || {}
  );
}
export async function save(q: Query, id: string, state: Workspace) {
  await q(
    "insert into workspaces values ($1,$2) on conflict(member) do update set state=excluded.state",
    [id, JSON.stringify(state)],
  );
}
export async function notify(
  q: Query,
  member: string,
  kind: string,
  id: string = randomUUID(),
) {
  await q(
    "insert into notices(id,member,kind) values($1,$2,$3) on conflict do nothing",
    [id, member, kind],
  );
}
export function limitFor(state: Workspace) {
  return state.plan && state.until && Date.parse(state.until) > Date.now()
    ? state.limit || 3
    : 3;
}
export function closes(trial: string, state: Workspace) {
  return (state.until || "") > trial ? state.until! : trial;
}
export async function credentials(me: Me, q: Query = query) {
  if (me.role !== "candidate" || me.demo) return [];
  const rows = await q(
    "select member,data from credentials where member=$1 or (data->>'status'='Verified' and data->>'market'='true' and data->>'taken'>=$2) order by data->>'taken' desc",
    [me.id, new Date(Date.now() - 367 * day).toISOString()],
  );
  return rows
    .filter((r) => r.member === me.id)
    .map(({ data: c }: { data: Credential }) => {
      if (!active(c) || !c.market) return c;
      const pool = new Map<string, Credential>();
      for (const r of rows)
        if (
          active(r.data) &&
          r.data.market &&
          r.data.path === c.path &&
          r.data.version === c.version &&
          r.data.score > (pool.get(r.member)?.score ?? -1)
        )
          pool.set(r.member, r.data);
      if (pool.get(me.id)?.id !== c.id) return c;
      const cohort = [...pool.values()];
      const parts = (r: Credential) => [r.objective, ...(r.rubric ?? [])];
      const dimensions = parts(c).map((v, i) =>
        compareScores(
          v,
          cohort.map((r) => parts(r)[i]).filter(Number.isFinite),
        ),
      );
      return {
        ...c,
        ...compareScores(
          c.score!,
          cohort.map((r) => r.score!),
        ),
        dimensions,
      };
    });
}
export async function admin(me: Me) {
  const permissions = scopes(me);
  if (!permissions.length) return;
  const can = (s: string) => permissions.includes(s);
  const teams =
    can("verification") || can("billing")
      ? (
          await query(
            "select m.id,m.company,w.state from workspaces w join members m on m.id=w.member where role='employer' and not demo and m.id<>$1",
            [me.id],
          )
        ).map(({ id, company, state: s }) => ({
          id,
          company,
          state: {
            verified: s.verified,
            proof: can("verification") ? s.proof : undefined,
            requested: can("billing") ? s.requested : undefined,
            plan: s.plan,
            until: s.until,
          },
        }))
      : [];
  return {
    permissions,
    teams,
    assessments: can("assessment")
      ? (
          await query(
            "select data from credentials where member<>$1 and data->>'status' in ('Pending','Disputed') order by data->>'due'",
            [me.id],
          )
        ).map((r) => r.data)
      : [],
    listingCount: can("source")
      ? Number((await query("select count(*) n from listings"))[0].n)
      : 0,
    failures: can("support")
      ? await query("select id,kind from notices where state='failed'")
      : [],
  };
}
export const extensionActions = [
  "verifyWork",
  "dispute",
  "moderate",
  "market",
  "verification",
  "verifyTeam",
  "subscribe",
  "activate",
  "import",
  "unlist",
  "alerts",
  "read",
  "retry",
  "draft",
  "stipend",
  "pause",
  "improve",
  "withdraw",
  "offerReply",
  "shareRank",
  "clearDocument",
];
export function reviseEvidence(d: Entry, score: number, reason: string) {
  d.changes = [
    ...(d.changes || []),
    {
      at: now(),
      reason,
      before: [...d.scores],
      after: [score, ...d.scores.slice(1)],
    },
  ];
  d.scores = [score, ...d.scores.slice(1)];
}
const item = z.object({
  company: short,
  title: short,
  city: short,
  mode: short,
  url: z.string().url().max(1200),
  pay: short.optional(),
  eligibility: z.string().max(600).optional(),
  expires: z.string().datetime(),
});
export async function ingest(
  q: Query,
  source: string,
  domain: string,
  items: unknown,
) {
  const records = parse(z.array(item).min(1).max(500), items);
  for (const r of records) {
    const u = new URL(r.url);
    check(
      u.protocol === "https:" &&
        !u.username &&
        !u.password &&
        u.hostname === domain &&
        Date.parse(r.expires) > Date.now(),
      "Use current listings on the authorized HTTPS domain.",
    );
    u.hash = "";
    for (const k of Array.from(u.searchParams.keys()))
      if (/^utm_|^ref$/i.test(k)) u.searchParams.delete(k);
    u.searchParams.sort();
    const id = u.href.replace(/\/$/, "");
    const v: Listing = { ...r, url: u.href, id, checked: now(), source };
    await q(
      "insert into listings values ($1,$2,$3) on conflict(id) do update set source=excluded.source,data=excluded.data",
      [id, source, JSON.stringify(v)],
    );
  }
}
export async function publicFeed(jobs: Job[]) {
  const key = (j: { title: string; company: string; city: string }) =>
    [j.title, j.company, j.city]
      .map((s) => s.toLowerCase().replace(/\s+/g, " "))
      .join("|");
  const seen = new Set(jobs.filter((j) => !j.closed && !j.sample).map(key));
  return (
    await query(
      "select data from listings where data->>'expires'>$1 and data->>'checked'>$2 order by data->>'checked' desc",
      [now(), new Date(Date.now() - 7 * day).toISOString()],
    )
  )
    .map((r) => r.data as Listing)
    .filter((r) => {
      if (seen.has(key(r))) return false;
      seen.add(key(r));
      return true;
    });
}
