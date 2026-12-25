import { z } from "zod";
import { Me, grade, paths, skillSets, standard } from "../shared/catalog";
import { check, parse, notify } from "./platform";
import { query, Query } from "./db";
import { generate } from "./coach";
import { extractSkills } from "../shared/portfolio";

export async function assistant(me: Me, b: any) {
  check(me.role === "employer");
  const task = parse(
    z.enum(["criteria", "compare", "feedback", "interview"]),
    b.task,
  );
  const path = parse(z.number().int().min(0).max(4), b.path);
  const skills = skillSets[path];
  const rows =
    task === "criteria"
      ? []
      : await query(
          "select a.id,a.data,j.job from applications a join jobs j on a.job=j.id where j.owner=$1 and a.id=any($2::text[]) and a.data->>'withdrawn' is null",
          [me.id, parse(z.array(z.string()).min(1).max(5), b.ids)],
        );
  if (task !== "criteria")
    check(
      rows.length === b.ids.length &&
        rows.every((r) => r.job.id === rows[0].job.id && r.job.path === path),
    );
  const sources = rows.map(({ data: d, job: j }, i) => {
    const mentioned = extractSkills(d.profile.project);
    return {
      label: "P" + (i + 1),
      reported: extractSkills(d.profile.skills),
      projectTopics: mentioned,
      observations: d.scores,
      assignmentTopics: extractSkills(d.stages?.at(-1)?.submission || ""),
      weights: j.weights,
    };
  });
  const evidence = sources.map(
    (s, i) =>
      s.label +
      " · " +
      rows[i].data.alias +
      " · Project mentions " +
      (s.projectTopics.join(", ") || "no recognized skills") +
      " · Reported " +
      (s.reported.join(", ") || "none") +
      " · " +
      skills
        .map((k, n) => k + " " + (s.observations[n] ?? "pending"))
        .join(", ") +
      (s.assignmentTopics.length
        ? " · Assignment mentions " + s.assignmentTopics.join(", ")
        : ""),
  );
  const first = sources[0];
  const focus =
    skills[first?.observations.findIndex((s: any) => s === null)] ?? skills[0];
  const local =
    task === "criteria"
      ? "Ask candidates for a work sample demonstrating " +
        skills.join(", ") +
        ". Evaluate correctness, trade-offs and how the result was checked."
      : task === "compare"
        ? "Compare evidence for the same skill. Ask about unobserved criteria before deciding."
        : task === "interview"
          ? "Walk through a decision involving " +
            focus +
            ". How did you test it, and what would you change?"
          : "Your project " +
            (first.projectTopics.length
              ? "mentions " + first.projectTopics.join(", ")
              : "describes your work") +
            ". To demonstrate " +
            focus +
            ", include a concrete example and how you checked its outcome.";
  const basis = [
    "R · " +
      paths[path] +
      " · " +
      skills
        .map((s, i) => s + " " + (first?.weights ?? standard)[i] + "%")
        .join(", "),
    ...evidence,
  ];
  if (b.cloud === true)
    try {
      const answer = await generate(
        me,
        "Prepare a concise " +
          task +
          " draft for human review. Cite only the provided R or P labels. Do not rank people, decide, invent claims, include identities or infer missing evidence. Unknown scores are pending.",
        { R: paths[path], skills, sources },
      );
      if (/\b(R|P[1-5])\b/.test(answer))
        return { answer, basis, source: "Gemini" };
    } catch {}
  return {
    answer: local,
    basis,
    source: b.cloud ? "Local · AI unavailable" : "Local",
  };
}
export async function explainSelection(q: Query, a: any, b: any, me: Me) {
  const rows = await q(
    "select id,member,data from applications where job=$1 and data->>'withdrawn' is null for update",
    [a.job],
  );
  const pool = rows.map((r) => ({
    ...r,
    ...grade(r.data.scores, a.vacancy.weights),
  }));
  const selected = pool.find((r) => r.id === a.id);
  const comparable = pool.filter(
    (r) =>
      r.score !== null &&
      !!r.data.credential === !!a.data.credential &&
      r.data.scores.every(
        (s: any, i: number) => (s == null) === (a.data.scores[i] == null),
      ),
  );
  const skipped = comparable.filter(
    (r) =>
      (b.outcome === "Offer"
        ? r.data.status === "Shortlisted" &&
          !["Declined", "Offer"].includes(r.data.stages?.at(-1)?.outcome)
        : r.data.status === "Submitted") &&
      r.score > selected.score &&
      selected.score !== null,
  );
  if (comparable.length >= 10)
    for (const r of skipped) {
      const why = parse(z.string().trim().min(12).max(600), b.reasons?.[r.id]);
      check(
        !/candidate\s+[a-z0-9]+|@|https?:/i.test(why),
        "Keep other applicants anonymous.",
      );
      r.data.explanations = [...(r.data.explanations || []), why];
      await q("update applications set data=$1 where id=$2", [
        JSON.stringify(r.data),
        r.id,
      ]);
      await notify(q, r.member, "Private screening feedback available");
    }
  await q(
    "insert into events(member,kind,record,details) values ($1,'selection',$2,$3)",
    [
      me.id,
      a.id,
      JSON.stringify({
        weights: a.vacancy.weights,
        pool: pool.map((r) => ({
          id: r.id,
          score: r.score,
          coverage: r.coverage,
          status: r.data.status,
        })),
      }),
    ],
  );
}
