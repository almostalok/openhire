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
  externalStages,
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
  "trackExternal",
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
  field: short.optional(),
  jobType: short.optional(),
  experience: short.optional(),
  skills: z.array(short).max(30).optional(),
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
      if (r.indexed && !r.source.startsWith("forms:")) return false;
      if (seen.has(key(r))) return false;
      seen.add(key(r));
      return true;
    });
}
export async function operate(q: Query, me: Me, action: string, b: any) {
  const candidate = me.role === "candidate",
    id = typeof b.id === "string" ? b.id : "";
  const allowed = (permission: string) =>
    check(scopes(me).includes(permission), "Operator permission required.");
  const audit = async (ref: string, details: any = {}) =>
    q("insert into events(member,kind,record,details) values ($1,$2,$3,$4)", [
      me.id,
      action,
      ref,
      JSON.stringify(details),
    ]);
  if (action === "trackExternal") {
    check(candidate && !me.demo && id);
    const [previous] = await q(
      "select data from external_tracking where member=$1 and listing=$2",
      [me.id, id],
    );
    if (b.remove === true) {
      await q("delete from external_tracking where member=$1 and listing=$2", [
        me.id,
        id,
      ]);
      return;
    }
    if (!previous) {
      check(b.status === "Opened");
      const [row] = await q(
        "select data from listings where id=$1 and data->>'expires'>$2 and data->>'checked'>$3",
        [id, now(), new Date(Date.now() - 7 * day).toISOString()],
      );
      check(row, "Listing no longer available.");
      await q("insert into external_tracking values ($1,$2,$3)", [
        me.id,
        id,
        JSON.stringify({
          listing: row.data,
          status: "Opened",
          updated: now(),
          followUp: "",
        }),
      ]);
      return;
    }
    if (b.status === "Opened" && b.manual !== true) return;
    const data = previous.data;
    if (b.status !== undefined)
      data.status = parse(z.enum(externalStages), b.status);
    if (b.followUp !== undefined)
      data.followUp = parse(z.union([z.literal(""), z.iso.date()]), b.followUp);
    if (["Offer", "Declined", "Withdrawn"].includes(data.status))
      data.followUp = "";
    data.updated = now();
    await q(
      "update external_tracking set data=$3 where member=$1 and listing=$2",
      [me.id, id, JSON.stringify(data)],
    );
    return;
  }
  if (action === "read") {
    await q("update notices set seen=true where member=$1", [me.id]);
    return;
  }
  if (action === "clearDocument") {
    await q(
      "update applications set data=data-'documentId' where member=$1 and data ? 'documentId'",
      [me.id],
    );
    await q("delete from documents where member=$1", [me.id]);
    return audit(me.id);
  }
  if (action === "retry") {
    allowed("support");
    await q(
      "update notices set state='waiting',tries=0,retry=now() where id=$1 and state='failed'",
      [id],
    );
    return audit(id);
  }
  if (action === "import") {
    allowed("source");
    const source = parse(short, b.source),
      domain = parse(short, b.domain);
    const reference = parse(note, b.permission);
    await ingest(q, source, domain, b.items);
    return audit(source, { domain, reference, count: b.items.length });
  }
  if (action === "unlist") {
    allowed("source");
    await q("delete from listings where source=$1", [parse(short, b.source)]);
    return audit(b.source);
  }
  if (action === "verifyWork") {
    check(
      candidate && !me.demo,
      "Use a personal account for reviewed assessments.",
    );
    const path = parse(z.number().int().min(0).max(4), b.path),
      answers = parse(z.array(z.number().finite()).length(2), b.answers),
      response = parse(z.string().trim().min(50).max(4000), b.response);
    check(
      !privateLine(response, me.profile.name),
      "Remove personal details before submitting.",
    );
    const recent = await q(
      "select id from credentials where member=$1 and data->>'path'=$2 and (data->>'taken'>$3 or data->>'status' in ('Pending','Disputed'))",
      [me.id, String(path), new Date(Date.now() - 30 * day).toISOString()],
    );
    check(
      !recent.length,
      "Allow 30 days and resolve outstanding reviews before retaking.",
    );
    let reused: Credential["reused"];
    if (b.reuse) {
      const [source] = await q(
        "select data from credentials where member=$1 and id=$2 for share",
        [me.id, parse(short, b.reuse)],
      );
      check(
        source && reusable(source.data, path),
        "Only an active, equivalent conversion task from your own Passport can be reused.",
      );
      answers[1] = source.data.answers[1];
      reused = { from: source.data.path, taken: source.data.taken };
    }
    const key = [
        [2, 2],
        [11, 5],
        [25, 6],
        [200, 5],
        [15, 75],
      ][path],
      cid = randomUUID();
    const c: Credential = {
      id: cid,
      path,
      taken: now(),
      answers,
      response,
      version: assessmentVersion(path),
      reused,
      status: "Pending",
      objective: answers.reduce((n, v, i) => n + (key[i] === v ? 20 : 0), 0),
      market: false,
      due: draftDeadline(),
    };
    await q("insert into credentials values($1,$2,$3)", [
      cid,
      me.id,
      JSON.stringify(c),
    ]);
    return audit(cid, { source: b.reuse || undefined });
  }
  if (["moderate", "dispute", "market"].includes(action)) {
    const [row] = await q("select * from credentials where id=$1 for update", [
      id,
    ]);
    check(row);
    const c: Credential = row.data;
    if (action === "moderate") {
      allowed("assessment");
      check(row.member !== me.id && ["Pending", "Disputed"].includes(c.status));
      const rubric = parse(
        z.array(z.number().int().min(0).max(20)).length(3),
        b.rubric,
      );
      const explanation = parse(note, b.note);
      if (c.score != null) c.prior = c.score;
      c.rubric = rubric;
      c.score = c.objective + rubric.reduce((x, y) => x + y, 0);
      c.note = explanation;
      c.status = process.env.OH_VALIDATED_PATHS?.split(",").includes(
        String(c.path),
      )
        ? "Verified"
        : "Reviewed";
      c.due = now();
      await notify(q, row.member, "Assessment review completed");
      for (const a of await q(
        "select a.*,j.owner from applications a join jobs j on j.id=a.job where a.data->>'credential'=$1 for update of a",
        [id],
      )) {
        if (a.data.withdrawn) continue;
        delete a.data.sharedRank;
        if (c.status !== "Verified") {
          a.data.credentialState = c.status;
          a.data.changes = [
            ...(a.data.changes || []),
            {
              at: now(),
              reason: "Assessment no longer verified",
              before: [...a.data.scores],
              after: [null, ...a.data.scores.slice(1)],
            },
          ];
          a.data.scores[0] = null;
        } else {
          reviseEvidence(
            a.data,
            c.score,
            "Standardized result corrected by moderator",
          );
          a.data.credentialState = c.status;
        }
        await q("update applications set data=$1 where id=$2", [
          JSON.stringify(a.data),
          a.id,
        ]);
        await notify(q, a.owner, "Shared assessment updated");
      }
    } else {
      check(candidate && row.member === me.id);
      if (action === "dispute") {
        check(!c.dispute && c.score != null);
        c.dispute = parse(note, b.note);
        c.status = "Disputed";
        c.due = draftDeadline();
        await q(
          "update applications set data=jsonb_set(data-'sharedRank','{credentialState}',to_jsonb('Disputed'::text)) where data->>'credential'=$1",
          [id],
        );
      } else {
        check(c.status === "Verified");
        c.market = b.share === true;
        if (!c.market)
          await q(
            "update applications set data=data-'sharedRank' where member=$1 and data->>'credential'=$2",
            [me.id, id],
          );
      }
    }
    await q("update credentials set data=$1 where id=$2", [
      JSON.stringify(c),
      id,
    ]);
    return audit(id, { status: c.status, score: c.score, prior: c.prior });
  }
  if (["verifyTeam", "activate"].includes(action)) {
    allowed(action === "activate" ? "billing" : "verification");
    check(
      id !== me.id &&
        (
          await q(
            "select id from members where id=$1 and role='employer' and not demo",
            [id],
          )
        ).length,
    );
    const state = await workspace(q, id, true);
    const reason = parse(note, b.reason);
    if (action === "verifyTeam") {
      check(state.proof);
      state.verified = b.approve === true;
      state.reason = reason;
    } else {
      const tier = parse(plan, b.plan),
        until = parse(z.string().datetime(), b.until);
      check(state.requested === tier && until > now() && state.verified);
      check(
        (
          await q(
            "insert into receipts(id,member) values($1,$2) on conflict do nothing returning id",
            ["manual:" + reason, id],
          )
        ).length,
        "Payment reference already used.",
      );
      Object.assign(state, {
        plan: tier,
        until,
        limit: tiers[tier],
        requested: undefined,
      });
    }
    await save(q, id, state);
    await notify(q, id, "Employer account updated");
    return audit(id, { reason, plan: state.plan, until: state.until });
  }
  if (action === "pause") {
    check(!candidate);
    const [row] = await q(
      "select job from jobs where owner=$1 and id=$2 for update",
      [me.id, id],
    );
    check(row);
    if (!b.paused) await checkCapacity(q, me);
    await q("update jobs set job=$1 where id=$2", [
      JSON.stringify({ ...row.job, paused: b.paused === true }),
      id,
    ]);
    return audit(id, { paused: b.paused });
  }
  if (["withdraw", "offerReply", "improve", "shareRank"].includes(action)) {
    check(candidate);
    const [a] = await q(
      "select a.*,j.owner,j.job as vacancy from applications a join jobs j on j.id=a.job where a.member=$1 and a.id=$2 for update",
      [me.id, id],
    );
    check(a && !a.data.withdrawn);
    const d = a.data as Entry;
    if (action === "withdraw") {
      check(!d.offerReply);
      d.withdrawn = now();
      delete d.sharedRank;
    }
    if (action === "offerReply") {
      check(d.stages?.at(-1)?.outcome === "Offer" && !d.offerReply);
      d.offerReply = parse(z.enum(["Interested", "Declined"]), b.reply);
    }
    if (action === "shareRank") {
      if (!b.share) delete d.sharedRank;
      else {
        const c = (await credentials(me, q)).find((c) => c.id === d.credential);
        check(
          c?.rank && c.count,
          "Share your best current result with at least ten comparable participants.",
        );
        d.sharedRank = c.rank + " of " + c.count + " · " + now().slice(0, 10);
      }
    }
    if (action === "improve") {
      const c = (await credentialsFor(q, me.id, a.vacancy.path)).find(
        (r) => r.id === b.credential,
      );
      check(
        c &&
          active(c) &&
          (d.scores[0] === null || !d.credential || c.score! > d.scores[0]),
        "Choose an active, improved result.",
      );
      reviseEvidence(d, c.score!, "Candidate shared a reviewed result");
      d.credential = c.id;
      d.credentialState = c.status;
      d.resultTaken = c.taken;
      delete d.sharedRank;
    }
    await q("update applications set data=$1 where id=$2", [
      JSON.stringify(d),
      id,
    ]);
    await notify(q, a.owner, "Application updated");
    return audit(id);
  }
  check(!me.demo);
  const w = await workspace(q, me.id, true);
  if (action === "alerts") {
    check(b.enabled !== true || w.emailVerified, "Confirm your email first.");
    w.emailAlerts = b.enabled === true;
  } else if (action === "draft" && candidate)
    w.draft = parse(z.string().max(600), b.text);
  else if (action === "stipend" && candidate)
    w.stipend = parse(z.number().min(0).max(1000), b.minimum);
  else if (action === "verification" && !candidate) {
    w.proof = parse(
      z
        .string()
        .url()
        .max(400)
        .refine((s) => s.startsWith("https://")),
      b.proof,
    );
    w.verified = false;
    delete w.reason;
  } else if (action === "subscribe" && !candidate)
    w.requested = parse(plan, b.plan);
  else check(false);
  await save(q, me.id, w);
  return audit(me.id);
}
export async function credentialsFor(
  q: Query,
  id: string,
  path: number,
): Promise<Credential[]> {
  return (
    await q(
      "select data from credentials where member=$1 and data->>'path'=$2 order by (data->>'score')::int desc nulls last",
      [id, String(path)],
    )
  ).map((r) => r.data);
}
export async function checkCapacity(q: Query, me: Me) {
  const w = await workspace(q, me.id, true);
  check(
    me.demo || closes(me.trial, w) > now(),
    "Trial ended. Resolve existing applications or renew.",
  );
  check(
    me.demo || process.env.OH_REQUIRE_VERIFICATION !== "1" || w.verified,
    "Verify your organization before posting.",
  );
  const [r] = await q(
    "select count(*) n from jobs where owner=$1 and coalesce(job->>'paused','false')='false'",
    [me.id],
  );
  check(me.demo || +r.n < limitFor(w), "Active vacancy limit reached.");
}
