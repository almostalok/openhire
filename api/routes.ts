import {
  Controller,
  Get,
  Post,
  Req,
  Res,
  Body,
  Param,
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from "@nestjs/common";
import { scrypt, randomUUID, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { query, transact } from "./db";
import { coach, aiReady } from "./coach";
import { mailReady } from "./mail";
import { privateLine } from "../shared/portfolio";
import {
  admin,
  credentials as passportRecords,
  credentialsFor,
  workspace,
  checkCapacity,
  notify,
  check,
  closes,
  extensionActions,
  operate,
  publicFeed,
} from "./platform";
import {
  billingReady,
  confirmMail,
  requestRecovery,
  recover,
  billingEvent,
  checkout,
  documentAction,
  download,
} from "./services";
import { active } from "../shared/platform";
import { assistant, explainSelection } from "./recruiter";
import {
  compareScores,
  Me,
  Job,
  Entry,
  Model,
  empty,
  grade,
  best,
  validWeights,
  day,
  skillSets,
  paths,
  SkillResult,
  historyFor,
  openForIntake,
} from "../shared/catalog";

const derive = promisify(scrypt);
const str = z.string().trim().min(1).max(100),
  career = z
    .number()
    .int()
    .min(0)
    .max(paths.length - 1);
const credentials = z.object({
  email: z.string().trim().email().max(200).toLowerCase(),
  password: z.string().min(10).max(160),
});
const anonymous = z
  .string()
  .trim()
  .min(2)
  .max(600)
  .refine(
    (v) => !/@|https?:|www\.|\d[\d +-]{8,}\d/i.test(v),
    "Remove contact details and links.",
  );
const profile = z
  .object({
    name: str,
    skills: anonymous.max(200),
    project: anonymous.min(12),
    years: z.number().min(0).max(60),
    pay: z.number().min(0).max(500),
    preferences: z
      .object({
        path: career,
        mode: z.enum(["Any", "On-site", "Remote", "Hybrid"]),
        kind: z.enum(["Both", "Full-time", "Internship"]),
      })
      .optional(),
  })
  .refine(
    (p) => !privateLine(p.skills, p.name) && !privateLine(p.project, p.name),
    "Remove identifying details from your project and skills before saving.",
  );
const pay = z.number().positive().max(1000);
const listing = z
  .object({
    title: str,
    city: str,
    experience: str,
    mode: z.enum(["Remote", "Hybrid", "On-site"]),
    path: career,
    weights: z
      .array(z.number())
      .refine(
        validWeights,
        "Use 100% in total and stay within 10 points of each default.",
      ),
    description: z.string().trim().min(20).max(1500),
    low: pay,
    high: pay,
    bonus: z.number().min(0).max(1000),
    benefits: str,
    bond: str,
    intern: z.boolean(),
  })
  .refine((v) => v.high >= v.low, "Maximum pay must be at least the minimum.");
function read<T>(schema: z.ZodType<T>, body: unknown): T {
  const r = schema.safeParse(body);
  if (!r.success) throw new BadRequestException(r.error.issues[0].message);
  return r.data;
}
function deny(error: string): never {
  throw new ForbiddenException(error);
}
const token = (req: any) =>
  req.headers.cookie?.match(/(?:^|;\s*)oh=([\w-]+)/)?.[1] || "";
async function user(req: any): Promise<Me | null> {
  const [m] = await query(
    "select m.id,m.email,m.role,m.profile,m.trial,m.demo,m.company from members m join sessions s on m.id=s.member where s.id=$1 and s.expires>now()",
    [token(req)],
  );
  return m && (!m.demo || process.env.OH_DEMO !== "0") ? m : null;
}
const after = (d: number) => new Date(Date.now() + d * day).toISOString();
async function snapshot(me: Me | null): Promise<Model> {
  const obligations = await query(
    `select j.owner,a.data->>'due' as due,a.data->>'responded' as responded,a.data->>'updated' as updated,a.data->>'reviewDue' as "reviewDue",a.data->>'answered' as answered from applications a join jobs j on j.id=a.job where a.data->>'due'>$1 or a.data->>'reviewDue'>$1
    union all select j.owner,s->>'due',s->>'responded',null,s->>'reviewDue',s->>'answered' from applications a join jobs j on j.id=a.job cross join lateral jsonb_array_elements(a.data->'stages') s where s->>'due'>$1 or s->>'reviewDue'>$1`,
    [after(-90)],
  );
  const histories = new Map<string, ReturnType<typeof historyFor>>();
  const jobs: Job[] = (
    await query(
      "select j.job,j.owner,m.trial,m.demo,w.state from jobs j join members m on m.id=j.owner left join workspaces w on w.member=m.id where ($1::text is null or owner=$1) and ($2 or owner<>'demo') order by (owner='demo'),job->>'posted' desc",
      [
        me?.role === "employer" ? me.id : me?.demo ? "demo" : null,
        process.env.OH_DEMO !== "0",
      ],
    )
  )
    .map((x) => {
      if (!histories.has(x.owner))
        histories.set(
          x.owner,
          historyFor(obligations.filter((o) => o.owner === x.owner)),
        );
      return {
        ...x.job,
        verified: !!x.state?.verified,
        closed:
          x.job.paused ||
          !openForIntake(closes(x.trial, x.state || {}), x.demo),
        history: histories.get(x.owner),
      };
    })
    .filter((j) => me || !j.closed);
  const listings = await publicFeed(jobs);
  if (!me) return { ...empty, jobs, listings };
  const employer = me.role === "employer";
  const account = await workspace(query, me.id);
  if (employer) me.trial = closes(me.trial, account);
  const docs = await query(
    "select id,name from documents where member=$1 order by created desc limit 1",
    [me.id],
  );
  const data = await query(
    "select a.*,m.email from applications a join members m on a.member=m.id join jobs j on j.id=a.job where " +
      (employer
        ? "j.owner=$1"
        : "a.job in (select job from applications where member=$1)"),
    [me.id],
  );
  const entries: Entry[] = [];
  for (const { member, id, job, data: d, email } of data) {
    if (!employer && member !== me.id) continue;
    const j = jobs.find((j) => j.id === job);
    if (!j) continue;
    const { score, coverage } = grade(d.scores, j.weights);
    const group = data
      .filter(
        (a) =>
          a.job === job &&
          !a.data.withdrawn &&
          !!a.data.credential === !!d.credential &&
          a.data.scores.every(
            (v: any, i: number) => (v == null) === (d.scores[i] == null),
          ),
      )
      .map((a) => grade(a.data.scores, j.weights))
      .filter((g) => g.score !== null && g.coverage === coverage);
    const visible = !employer || (d.status === "Shortlisted" && !d.withdrawn);
    const skillRanks = d.scores.map((v: number | null, i: number) => {
      const pool = data.filter(
        (a) =>
          a.job === job &&
          !a.data.withdrawn &&
          a.data.scores[i] != null &&
          (i !== 0 || !!a.data.credential === !!d.credential),
      );
      return compareScores(
        d.withdrawn ? null : v,
        pool.map((a) => a.data.scores[i]),
      );
    });
    entries.push({
      ...d,
      skillRanks,
      credential: employer ? undefined : d.credential,
      documentId: undefined,
      hasDocument: !!d.documentId && visible,
      id,
      job,
      profile: { ...d.profile, name: visible ? d.profile.name : "" },
      email: visible ? email : undefined,
      score,
      coverage,
      average: undefined,
      ...compareScores(
        d.withdrawn ? null : score,
        group.map((g) => g.score!),
      ),
    });
  }
  entries.sort((a, b) => b.created.localeCompare(a.created));
  const saved = (
    await query("select job from saved where member=$1", [me.id])
  ).map((s) => s.job);
  const results: SkillResult[] = await query(
    "select path,taken,score from attempts where member=$1 order by taken desc",
    [me.id],
  );
  const stats = [];
  if (results.length) {
    const rows = await query(
      "select a.* from attempts a join members m on m.id=a.member where m.demo=$1 and a.taken>=$2",
      [me.demo, after(-367)],
    );
    for (const path of new Set(results.map((r) => r.path))) {
      const mine = best(results, path);
      if (!mine) continue;
      const scores = new Map<string, number>();
      for (const r of rows)
        if (best([r], path))
          scores.set(r.member, Math.max(scores.get(r.member) || 0, r.score));
      stats.push({
        path,
        ...compareScores(mine.score, [...scores.values()]),
      });
    }
  }
  const practice =
    employer || me.demo
      ? []
      : await query(
          "select path,completed from practice where member=$1 order by completed desc limit 50",
          [me.id],
        );
  return {
    me,
    listings: employer ? [] : listings,
    external:
      employer || me.demo
        ? []
        : (
            await query(
              "select data from external_tracking where member=$1 order by data->>'updated' desc",
              [me.id],
            )
          ).map((r) => r.data),
    workspace: { ...account, customer: undefined, reference: undefined },
    credentials: await passportRecords(me),
    ops: await admin(me),
    billing: billingReady(),
    mailReady: mailReady(),
    sampleSharing: process.env.OH_DEMO !== "0",
    documentName: docs[0]?.name,
    notices: await query(
      "select id,kind,created from notices where member=$1 and not seen order by created desc limit 60",
      [me.id],
    ),
    jobs,
    saved,
    entries,
    results,
    stats,
    practice,
    ai: aiReady(),
  };
}
@Controller("api")
export class Hiring {
  @Get("document/:id") async document(
    @Req() req: any,
    @Param("id") id: string,
    @Res() res: any,
  ) {
    const me = await user(req);
    check(me);
    await download(me, id, res);
  }
  @Get("state") async state(@Req() req: any) {
    return snapshot(await user(req));
  }
  @Post(":action") async run(
    @Param("action") action: string,
    @Body() body: any,
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    if (action === "billingEvent") return billingEvent(req);
    const login = async (id: string | null) => {
      const key = randomUUID();
      await query("delete from sessions where id=$1 or expires<=now()", [
        token(req),
      ]);
      if (id)
        await query("insert into sessions values ($1,$2,$3)", [
          key,
          id,
          after(7),
        ]);
      res.cookie("oh", key, {
        httpOnly: true,
        secure: process.env.OH_PUBLIC_DEPLOYMENT === "1",
        sameSite: "lax",
        maxAge: id ? 7 * day : 0,
        path: "/",
      });
      return snapshot(
        id ? await user({ headers: { cookie: "oh=" + key } }) : null,
      );
    };
    if (action === "logout") return login(null);
    if (action === "requestRecovery") {
      await requestRecovery(read(credentials.shape.email, body.email));
      return { ok: true };
    }
    if (action === "recover") {
      const { email, password } = read(credentials, body);
      await recover(
        email,
        read(z.string().trim().length(32), body.code),
        async (id) =>
          ((await derive(password, id, 64)) as Buffer).toString("hex"),
      );
      return { ok: true };
    }
    if (action === "demo" && process.env.OH_DEMO !== "0")
      return login(body.role === "employer" ? "demo" : "visitor0");
    if (action === "register") {
      const { email, password } = read(credentials, body);
      if (
        process.env.OH_FREE_PILOT === "1" &&
        !(process.env.OH_PILOT_EMAILS || "")
          .split(",")
          .some((x) => x.trim().toLowerCase() === email)
      )
        throw new ForbiddenException(
          "Registration is currently limited to invited email addresses.",
        );
      const role = read(z.enum(["candidate", "employer"]), body.role);
      const p =
        role === "candidate"
          ? read(profile, body.profile)
          : (read(
              z.object({ lead: str, position: str }).optional(),
              body.recruiter,
            ) ?? {});
      const company = role === "employer" ? read(str, body.company) : "";
      const id = randomUUID(),
        key = (await derive(password, id, 64)) as Buffer;
      const ok = await query(
        "insert into members(id,email,secret,role,company,trial,profile) values ($1,$2,$3,$4,$5,$6,$7) on conflict do nothing returning id",
        [
          id,
          email,
          key.toString("hex"),
          role,
          company,
          after(30),
          JSON.stringify(p),
        ],
      );
      if (!ok.length)
        throw new BadRequestException("This email is in use. Log in instead.");
      return login(id);
    }
    if (action === "login") {
      const { email, password } = read(credentials, body);
      const [m] = await query(
        "select * from members where email=$1 and not demo",
        [email],
      );
      const key = (await derive(password, m?.id ?? randomUUID(), 64)) as Buffer;
      if (!m || !timingSafeEqual(key, Buffer.from(m.secret, "hex")))
        throw new UnauthorizedException("Check your email and password.");
      return login(m.id);
    }
    const me = await user(req);
    if (!me) throw new UnauthorizedException("Log in to continue.");
    if (
      process.env.OH_PUBLIC_DEPLOYMENT === "1" &&
      ["apply", "publish", "document", "checkout"].includes(action) &&
      !(await workspace(query, me.id)).emailVerified
    )
      throw new ForbiddenException("Confirm your email in your profile first.");
    if (action === "coach") return coach(me, body);
    if (action === "confirmMail") {
      await confirmMail(me, body.code);
      return snapshot(me);
    }
    if (action === "checkout") return checkout(me, body);
    if (action === "assistant") return assistant(me, body);
    if (action === "document") {
      await documentAction(me, body);
      return snapshot(me);
    }
    const employer = me.role === "employer";
    await transact(async (q) => {
      const id = randomUUID();
      const record = async (ref: string, details: any = {}) =>
        q(
          "insert into events(member,kind,record,details) values ($1,$2,$3,$4)",
          [me.id, action, ref, JSON.stringify(details)],
        );
      await q("select id from members where id=$1 for update", [me.id]);
      if (extensionActions.includes(action)) {
        await operate(q, me, action, body);
        return;
      }
      if (action === "practice" && !employer && !me.demo) {
        await q(
          "insert into practice(member,path,completed) values ($1,$2,$3)",
          [me.id, read(career, body.path), after(0)],
        );
        return;
      }
      if (action === "profile" && !employer && !me.demo) {
        const p = read(profile, body.profile);
        await q(
          "insert into workspaces(member,state) values ($1,'{\"version\":1}') on conflict(member) do update set state=(workspaces.state-'draft')||jsonb_build_object('version',coalesce((workspaces.state->>'version')::int,0)+1)",
          [me.id],
        );
        await q("update members set profile=$1 where id=$2", [
          JSON.stringify(p),
          me.id,
        ]);
        return record(me.id);
      }
      if (action === "publish" && employer) {
        if (me.demo) deny("Create your own employer account to publish.");
        await checkCapacity(q, me);
        const fields = read(listing, body);
        const j: Job = {
          ...fields,
          variable: read(z.number().min(0).max(1000), body.variable ?? 0),
          id,
          sample: false,
          company: me.company,
          ...read(
            z.object({ lead: str.optional(), position: str.optional() }),
            me.profile,
          ),
          skills: skillSets[fields.path],
          mark: fields.path,
          posted: after(0),
        };
        await q("insert into jobs values ($1,$2,$3)", [
          id,
          me.id,
          JSON.stringify(j),
        ]);
        return record(id);
      }
      if (action === "assess" && !employer) {
        const { path, answers } = read(
          z.object({
            path: career,
            answers: z.array(z.number().int().min(0).max(2)).length(3),
          }),
          body,
        );
        if (
          (
            await q(
              "select 1 from attempts where member=$1 and path=$2 and taken>$3",
              [me.id, path, after(-30)],
            )
          ).length
        )
          deny("Wait 30 days before retaking this check.");
        const score = Math.round(
          (100 * answers.filter((a, i) => a === [1, 0, 2][i]).length) / 3,
        );
        await q("insert into attempts values ($1,$2,$3,$4)", [
          me.id,
          path,
          score,
          after(0),
        ]);
        return record(String(path), { score });
      }
      const ref = read(str, body.id);
      if (action === "revise" && employer) {
        const [row] = await q(
          "select job from jobs where id=$1 and owner=$2 for update",
          [ref, me.id],
        );
        if (
          !row ||
          !openForIntake(closes(me.trial, await workspace(q, me.id)), me.demo)
        )
          deny("Role unavailable for edits.");
        const j: Job = row.job;
        const weights = read(
          z
            .array(z.number())
            .refine(validWeights, "Check the weight limits and total."),
          body.weights,
        );
        const reason = read(z.string().trim().min(12).max(600), body.reason);
        if (body.revision !== (j.revisions?.length ?? 0))
          deny("Criteria changed. Refresh and try again.");
        if (weights.every((w, i) => w === j.weights[i]))
          deny("Change at least one weight.");
        const revision = {
          before: j.weights,
          after: weights,
          reason,
          at: after(0),
        };
        await q("update jobs set job=$1 where id=$2", [
          JSON.stringify({
            ...j,
            weights,
            revisions: [...(j.revisions || []), revision],
          }),
          ref,
        ]);
        for (const a of await q(
          "select member from applications where job=$1",
          [ref],
        ))
          await notify(q, a.member, "Published criteria changed");
        return record(ref, revision);
      }
      if ((action === "apply" || action === "save") && !employer) {
        const [row] = await q(
          "select j.job,j.owner,m.trial,m.demo from jobs j join members m on m.id=j.owner where j.id=$1 for share of j",
          [ref],
        );
        if (!row || (me.demo && !row.job.sample)) deny("Role unavailable.");
        const j: Job = row.job;
        if (action === "save") {
          if (body.saved === true)
            await q("insert into saved values ($1,$2) on conflict do nothing", [
              me.id,
              ref,
            ]);
          else
            await q("delete from saved where member=$1 and job=$2", [
              me.id,
              ref,
            ]);
          return;
        }
        if (me.demo !== j.sample)
          deny("Use the candidate demo for sample applications.");
        if (
          (
            await q("select id from applications where member=$1 and job=$2", [
              me.id,
              ref,
            ])
          ).length
        )
          return;
        if (
          j.paused ||
          !openForIntake(
            closes(row.trial, await workspace(q, row.owner)),
            row.demo,
          )
        )
          deny("This role is closed to new applications.");
        const revision = j.revisions?.length ?? 0;
        if ((body.revision ?? 0) !== revision)
          deny(
            "The criteria changed. Refresh and review the new weights before applying.",
          );
        const evidence = best(
          await q("select * from attempts where member=$1", [me.id]),
          j.path,
        );
        const account = await workspace(q, me.id);
        const approved = (
          await q("select profile from members where id=$1", [me.id])
        )[0].profile;
        const { name, skills, project, years } = approved;
        const pay = j.intern ? account.stipend : approved.pay;
        if (body.profileVersion != null)
          check(
            body.profileVersion === (account.version ?? 0),
            "Profile changed. Refresh before submitting.",
          );
        const cert = body.credential
          ? (await credentialsFor(q, me.id, j.path)).find(
              (c) => c.id === body.credential && active(c),
            )
          : undefined;
        if (body.credential) check(cert, "Result expired or unavailable.");
        if (body.share === true && !cert)
          check(
            process.env.OH_DEMO !== "0",
            "Only verified results can be shared.",
          );
        if (body.share === true && !cert)
          check(
            evidence &&
              (!body.resultTaken || body.resultTaken === evidence.taken),
            "Review your current result before sharing.",
          );
        const doc = body.document
          ? (
              await q(
                "select id from documents where member=$1 order by created desc limit 1",
                [me.id],
              )
            )[0]
          : null;
        if (body.document) check(doc, "Upload your original first.");
        const publicProfile = { name, skills, project, years };
        const submitted = Date.now();
        const data = {
          profile: publicProfile,
          profileVersion: account.version ?? 0,
          credential: cert?.id,
          credentialState: cert?.status,
          documentId: doc?.id,
          resultTaken:
            cert?.taken ?? (body.share === true ? evidence?.taken : undefined),
          alias: "Candidate " + id.slice(0, 6).toUpperCase(),
          status: "Submitted",
          created: new Date(submitted).toISOString(),
          due: new Date(submitted + 7 * day).toISOString(),
          note: "",
          review: "",
          answer: "",
          match: !pay
            ? "Not specified"
            : pay <= j.high
              ? "Within budget"
              : "Above budget",
          revision,
          scores: [
            cert?.score ??
              (body.share === true ? (evidence?.score ?? null) : null),
            null,
            null,
          ],
        };
        if (
          (
            await q(
              "insert into applications values ($1,$2,$3,$4) on conflict do nothing returning id",
              [id, me.id, ref, JSON.stringify(data)],
            )
          ).length
        )
          await record(id, {
            due: data.due,
            revision,
            shared: body.share === true && !!evidence,
            credential: cert?.id,
            document: !!doc,
          });
        await notify(q, row.owner, "New application");
        return;
      }
      const [a] = await q(
        "select a.*,j.owner,j.job as vacancy from applications a join jobs j on j.id=a.job where a.id=$1 for update",
        [ref],
      );
      if (!a || (employer ? a.owner : a.member) !== me.id)
        deny("Application unavailable.");
      const d = a.data;
      if (action === "stageReview" || action === "stageAnswer") {
        const stage = d.stages?.find(
          (s: import("../shared/catalog").Stage) => s.id === body.stage,
        );
        check(stage?.feedback);
        const note = read(z.string().trim().min(12).max(1000), body.message);
        if (action === "stageReview") {
          check(!employer && !stage.review && !d.withdrawn);
          stage.review = note;
          stage.reviewDue = after(5);
        } else {
          check(employer && stage.review && !stage.answer);
          if (body.advance === true) {
            check(
              !d.withdrawn &&
                stage.outcome === "Declined" &&
                stage === d.stages.at(-1),
            );
            stage.originalOutcome = stage.outcome;
            stage.outcome = "Advance";
          }
          stage.answer = note;
          stage.answered = after(0);
        }
        await q("update applications set data=$1 where id=$2", [
          JSON.stringify(d),
          ref,
        ]);
        await notify(q, employer ? a.member : a.owner, "Round review updated");
        return record(ref, { stage: stage.id, outcome: stage.outcome });
      }
      if (d.withdrawn && !["answer", "review"].includes(action))
        deny("Application withdrawn.");
      if (
        ["invite", "accept", "reschedule", "complete", "evaluate"].includes(
          action,
        )
      ) {
        if (d.status !== "Shortlisted") deny("Shortlist the applicant first.");
        const stages: import("../shared/catalog").Stage[] = (d.stages ??= []);
        const stage = stages.at(-1);
        if ((stage?.id ?? null) !== (body.stage ?? null))
          deny("This round changed. Refresh first.");
        const note = () =>
          read(z.string().trim().min(12).max(2000), body.message);
        if (
          action === "invite" &&
          employer &&
          (!stage ||
            stage.outcome === "Advance" ||
            stage.outcome === "Reschedule")
        ) {
          const kind = read(z.enum(["Assignment", "Interview"]), body.kind);
          const time =
            kind === "Interview"
              ? read(
                  z
                    .string()
                    .datetime()
                    .refine(
                      (t) => Date.parse(t) > Date.now(),
                      "Choose a future interview time.",
                    ),
                  body.time,
                )
              : undefined;
          const questions =
            kind === "Assignment"
              ? read(
                  z.array(z.string().trim().min(3).max(300)).max(5),
                  body.questions ?? [],
                )
              : undefined;
          stages.push({
            kind,
            id,
            prompt: note(),
            questions,
            time,
            created: after(0),
          });
        } else if (
          !stage ||
          stage.outcome ||
          (stage.due && action !== "evaluate")
        )
          deny("Round unavailable.");
        else if (
          stage.kind === "Interview" &&
          !employer &&
          action === "reschedule"
        ) {
          stage.outcome = "Reschedule";
          stage.submission = note();
        } else if (
          stage.kind === "Interview" &&
          !employer &&
          action === "accept" &&
          !stage.accepted
        ) {
          stage.accepted = after(0);
        } else if (action === "complete") {
          if (stage.kind === "Assignment") {
            if (employer) deny("Only the applicant can submit work.");
            if (stage.questions?.length)
              stage.answers = read(
                z
                  .array(z.string().trim().min(1).max(1200))
                  .length(stage.questions.length),
                body.answers,
              );
            stage.submission = note();
          } else if (!stage.accepted || Date.parse(stage.time!) > Date.now())
            deny("Wait until the confirmed interview has taken place.");
          stage.completed = after(0);
          stage.due = new Date(
            Date.parse(stage.completed) + 5 * day,
          ).toISOString();
        } else if (action === "evaluate" && employer && stage.due) {
          stage.outcome = read(
            z.enum(["Advance", "Offer", "Declined"]),
            body.outcome,
          );
          stage.feedback = note();
          if (stage.outcome === "Offer")
            await explainSelection(
              q,
              a,
              { reasons: body.reasons, outcome: "Offer" },
              me,
            );
          stage.responded = after(0);
        } else deny("Action not available.");
        await q("update applications set data=$1 where id=$2", [
          JSON.stringify(d),
          ref,
        ]);
        await notify(q, employer ? a.member : a.owner, "Hiring round updated");
        return record(ref, {
          stage: stages.at(-1)?.id,
          outcome: stages.at(-1)?.outcome,
        });
      }
      const message = read(
        z
          .string()
          .trim()
          .min(action === "message" ? 1 : 12)
          .max(800),
        body.message,
      );
      if (
        action === "update" &&
        employer &&
        d.status === "Submitted" &&
        !d.updated
      ) {
        d.update = message;
        d.updated = after(0);
      } else if (action === "message" && d.status === "Shortlisted") {
        d.messages = [
          ...(d.messages || []),
          { role: me.role, text: message, time: after(0) },
        ];
      } else if (
        action === "decision" &&
        employer &&
        d.status === "Submitted"
      ) {
        d.status = read(z.enum(["Shortlisted", "Declined"]), body.status);
        d.note = message;
        d.responded = after(0);
        d.decisionWeights = a.vacancy.weights;
        d.decisionScores = [...d.scores];
        if (d.status === "Shortlisted")
          await explainSelection(q, a, { reasons: body.reasons }, me);
        d.scores = [
          d.scores[0],
          ...read(
            z.array(z.number().int().min(0).max(100).nullable()).length(2),
            body.ratings,
          ),
        ];
      } else if (action === "review" && !employer && d.note && !d.review) {
        d.review = message;
        d.reviewDue = after(5);
      } else if (action === "answer" && employer && d.review && !d.answer) {
        if (body.correct === true) {
          const ratings = read(
            z.array(z.number().int().min(0).max(100).nullable()).length(2),
            body.ratings,
          );
          const status = read(z.enum(["Declined", "Shortlisted"]), body.status);
          if (d.status === "Shortlisted" && status !== "Shortlisted")
            deny(
              "An existing shortlist cannot be revoked through a correction.",
            );
          if (
            status === d.status &&
            ratings.every((v, i) => v === d.scores[i + 1])
          )
            deny(
              "Change a rating or decision, or choose to uphold the result.",
            );
          if (status === "Shortlisted" && d.status === "Declined")
            await explainSelection(q, a, { reasons: body.reasons }, me);
          d.original = {
            status: d.status,
            scores: d.scores,
            weights:
              d.decisionWeights ??
              a.vacancy.revisions?.[0]?.before ??
              a.vacancy.weights,
          };
          d.scores = [d.scores[0], ...ratings];
          d.status = status;
        }
        d.answered = after(0);
        d.answer = message;
      } else deny("This action is no longer available.");
      await q("update applications set data=$1 where id=$2", [
        JSON.stringify(d),
        ref,
      ]);
      await notify(
        q,
        employer ? a.member : a.owner,
        action === "message" ? "New message" : "Application updated",
      );
      await record(ref, { status: d.status });
    });
    return snapshot(await user(req));
  }
}
