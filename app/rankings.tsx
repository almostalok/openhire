import { useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  LockKeyhole,
  Trophy,
  BriefcaseBusiness,
  GraduationCap,
  ChevronRight,
  Sparkles,
  MessageCircle,
} from "lucide-react";
import {
  best,
  Comparison,
  paths,
  skillSets,
  preferencesFor,
  standing,
  currentStatus,
  nextDue,
  validUntil,
} from "../shared/catalog";
import { active } from "../shared/platform";
import { useApp, date, Blank } from "./ui";

const exercises: Record<string, string> = {
  JavaScript:
    "Build a search filter for a list of roles. Test empty queries, duplicate titles and mixed case.",
  React:
    "Build a saved-jobs list. Show loading, empty and error states, then test keyboard navigation.",
  Debugging:
    "Reproduce a stale search result. Trace the requests, fix the race and add a regression test.",
  SQL: "Calculate weekly revenue by customer. Check null prices and duplicate orders against a hand-counted sample.",
  Spreadsheets:
    "Create a pivot table for weekly sales. Reconcile its totals against the source rows and flag blanks.",
  "Data visualization":
    "Plot monthly retention by cohort. Label the denominator and explain one unusual change.",
  Requirements:
    "Turn a vague checkout request into two measurable acceptance tests and one failure case.",
  "Process mapping":
    "Map a refund from request to payment. Mark handoffs, delays and one exception.",
  Campaigns:
    "Draft an A/B test with one changed variable. Define the audience, metric and stopping rule.",
  SEO: "Audit one page against a search query. Rewrite its title and measure the change in click-through rate.",
  Analytics:
    "Calculate conversion by channel and check whether traffic mix explains the difference.",
  Prospecting:
    "Choose three potential accounts and write a relevant opening question for each.",
  Communication:
    "Record a short discovery call. Summarize the buyer’s problem and agree on a concrete next step.",
  CRM: "Create a sample pipeline with owners, follow-up dates and exit criteria for every stage.",
  Correctness:
    "Check your answer against a hand-worked example. Correct each mismatch and explain why it happened.",
  Reasoning:
    "State your assumptions, compare two approaches and explain why your choice fits the constraints.",
  Validation:
    "Test a normal case, a boundary and a failure. Write the expected outcome before checking your work.",
};
type Row = {
  name: string;
  score: number | null;
  max: number;
  comparison?: Comparison;
  label: string;
};
function rankText(c?: Comparison) {
  if (!c?.rank || c.count < 10) return "Pending";
  return c.count < 100
    ? "#" + c.rank
    : standing(c.rank, c.count).split(" · ")[0];
}
export function Rankings({ focus }: { focus: string }) {
  const { data, go } = useApp();
  const entries = data.entries.filter(
    (e) => !e.withdrawn && data.jobs.some((j) => j.id === e.job),
  );
  const [career, switchMode] = useState(
    focus.startsWith("career") || (!entries.length && !focus),
  );
  const [jobId, pickJob] = useState(focus);
  const [careerPath, pickPath] = useState(
    focus.startsWith("career:")
      ? Number(focus.split(":")[1])
      : preferencesFor(data.me!.profile).path,
  );
  const [selected, select] = useState<number | null>(null);
  const [metric, pickMetric] = useState(-1);
  const [sampleMode, setSample] = useState(false);
  const entry = career
    ? undefined
    : (entries.find((e) => e.job === jobId) ??
      entries.find((e) => e.rank) ??
      entries[0]);
  const job = data.jobs.find((j) => j.id === entry?.job);
  const path = job?.path ?? careerPath;
  const records = data.credentials?.filter((c) => c.path === path) ?? [];
  const verified =
    records.find((c) => active(c) && c.market && c.count != null) ??
    records.find(active);
  const attempt = best(data.results, path);
  const sample = career && !!attempt && (sampleMode || !verified);
  const credential = career && !sample ? verified : undefined;
  const skill = skillSets[path][0];
  const group: Comparison | undefined =
    entry ??
    (sample
      ? data.stats.find((s) => s.path === path)
      : credential?.count != null && credential.market
        ? {
            count: credential.count,
            rank: credential.rank ?? 0,
            average: credential.average,
          }
        : undefined);
  const score = entry
    ? entry.score
    : sample
      ? attempt!.score
      : (credential?.score ?? null);
  const rows: Row[] =
    entry && job
      ? job.skills.map((name, i) => ({
          name,
          score: entry.scores[i],
          max: 100,
          label: job.weights[i] + "% weight",
          comparison: entry.skillRanks?.[i],
        }))
      : credential
        ? [credential.objective, ...(credential.rubric ?? [])].map(
            (score, i) => ({
              name: [skill, "Correctness", "Reasoning", "Validation"][i],
              max: i ? 20 : 40,
              score,
              label: i ? "Human review" : "Objective",
              comparison: credential.dimensions?.[i],
            }),
          )
        : [
            {
              name: skill,
              score,
              max: 100,
              label: sample ? "Sample check" : "Assessment",
              comparison: group,
            },
          ];
  const priority = rows.reduce(
    (a, r, i) =>
      r.score !== null &&
      (rows[a].score === null || r.score / r.max < rows[a].score! / rows[a].max)
        ? i
        : a,
    0,
  );
  const row = rows[selected ?? priority] ?? rows[priority];
  const average = row.comparison?.average;
  const delta =
    row.score != null && average != null ? row.score - average : null;
  const pending = entry && nextDue(entry);
  const notes = entry
    ? [
        ["Screening", entry.note],
        ...(entry.explanations ?? []).map((text) => [
          "Selection feedback",
          text,
        ]),
        ["Review", entry.answer],
        ...(entry.stages ?? []).flatMap((s, i) => [
          [s.kind + " " + (i + 1), s.feedback],
          ["Review", s.answer],
        ]),
      ].filter((n) => n[1])
    : [];
  const reset = () => {
    pickMetric(-1);
    select(null);
    setSample(false);
  };
  const result = credential ?? (sample ? attempt : undefined);
  const scoped = entry && metric >= 0 ? rows[metric] : undefined;
  const shownGroup = scoped ? scoped.comparison : group;
  const shownScore = scoped ? scoped.score : score;
  const status =
    shownScore == null
      ? "Awaiting evidence"
      : shownGroup?.rank
        ? rankText(shownGroup)
        : shownGroup
          ? "Forming"
          : "Private";
  return (
    <section className="desk rankings">
      <div className="pageTitle">
        <h1>Leaderboard</h1>
        <small>
          <LockKeyhole />{" "}
          {data.me?.demo ? "Demo · Fictional data" : "Your comparisons"}
        </small>
      </div>
      <div className="rankFilters">
        <div>
          {["Job rankings", "Career rankings"].map((text, i) => (
            <button
              key={text}
              aria-pressed={career === !!i}
              onClick={() => {
                switchMode(!!i);
                reset();
              }}
            >
              {i ? <GraduationCap /> : <BriefcaseBusiness />}
              {text}
            </button>
          ))}
        </div>
        {career ? (
          <select
            aria-label="Career path"
            value={path}
            onChange={(e) => {
              pickPath(+e.target.value);
              reset();
            }}
          >
            {paths.map((p, i) => (
              <option value={i} key={p}>
                {p}
              </option>
            ))}
          </select>
        ) : (
          entry && (
            <select
              aria-label="Application"
              value={entry.job}
              onChange={(e) => {
                pickJob(e.target.value);
                reset();
              }}
            >
              {entries.map((e) => {
                const j = data.jobs.find((j) => j.id === e.job)!;
                return (
                  <option key={e.id} value={e.job}>
                    {j.title} · {j.company}
                  </option>
                );
              })}
            </select>
          )
        )}
      </div>
      {career && attempt && verified && (
        <div className="chips choice">
          {["Verified", "Sample"].map((t, i) => (
            <button
              key={t}
              aria-pressed={sample === !!i}
              className={sample === !!i ? "active" : ""}
              onClick={() => {
                setSample(!!i);
                select(null);
              }}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      {!career && !entry ? (
        <Blank>
          No active applications to compare. Apply for a role to start tracking
          your rank.
          <button className="black" onClick={() => go("work")}>
            Discover jobs <ArrowRight />
          </button>
        </Blank>
      ) : (
        <>
          {entry && (
            <div className="chips choice metricSwitch">
              {["Overall", ...rows.map((r) => r.name)].map((name, i) => (
                <button
                  key={i}
                  aria-pressed={metric === i - 1}
                  className={metric === i - 1 ? "active" : ""}
                  onClick={() => {
                    pickMetric(i - 1);
                    select(i === 0 ? null : i - 1);
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          <div className="rankBanner">
            <div aria-live="polite">
              <small>
                <Trophy />{" "}
                {career
                  ? sample
                    ? "SAMPLE / " + skill
                    : "CAREER / " + skill
                  : "JOB / " + (scoped?.name ?? currentStatus(entry!))}
              </small>
              <strong>{status}</strong>
              <p>
                {shownGroup?.rank
                  ? (shownGroup.count < 50 ? "Provisional · " : "") +
                    shownGroup.count +
                    " comparable " +
                    (career ? "participants" : "applicants")
                  : shownScore == null
                    ? career
                      ? "Start with a Skills Passport assessment."
                      : "Your rank starts with the first scored skill."
                    : shownGroup
                      ? standing(0, shownGroup.count) + " to show your rank"
                      : "Opt in through Skills Passport to compare."}
              </p>
            </div>
            <div className="rankSummary">
              <div>
                <small>
                  {career
                    ? "Assessment"
                    : scoped
                      ? "Skill score"
                      : "Weighted score"}
                </small>
                <b>
                  {shownScore ?? "—"}
                  <em> /100</em>
                </b>
              </div>
              <div>
                <small>Group average</small>
                <b>
                  {shownGroup?.average ?? "—"}
                  <em> /100</em>
                </b>
              </div>
              <div>
                <small>{career ? "Evidence" : "Coverage"}</small>
                <b>
                  {entry
                    ? entry.coverage + "%"
                    : sample
                      ? "Sample"
                      : credential
                        ? "Verified"
                        : "None"}
                </b>
              </div>
            </div>
          </div>
          <div className="rankColumns">
            <div className="stack">
              <article className="panel stack breakdown">
                <h2>
                  {credential ? skill + " breakdown" : "Skill comparison"}
                </h2>
                <small className="rankLegend">
                  <i /> You <i /> Group average
                </small>
                {rows.map((r, i) => (
                  <button
                    key={r.name}
                    aria-pressed={r === row}
                    onClick={() => {
                      select(i);
                      if (entry) pickMetric(i);
                    }}
                  >
                    <div>
                      <b>{r.name}</b>
                      <small>{r.label}</small>
                    </div>
                    <div className="scoreTrack">
                      <b>
                        {r.score == null ? "Unscored" : r.score + " / " + r.max}
                      </b>
                      <div>
                        {r.score != null && (
                          <i style={{ width: (r.score * 100) / r.max + "%" }} />
                        )}
                        {r.comparison?.average != null && (
                          <span
                            style={{
                              left: (r.comparison.average * 100) / r.max + "%",
                            }}
                          />
                        )}
                      </div>
                    </div>
                    <div>
                      {r.comparison?.rank ? (
                        <>
                          <b>{rankText(r.comparison)}</b>
                          <small>
                            {r.comparison.count < 50 ? "Provisional · " : ""}
                            {r.comparison.count} people
                          </small>
                        </>
                      ) : (
                        <small>
                          {r.score == null
                            ? "Pending"
                            : r.comparison
                              ? standing(0, r.comparison.count)
                              : "Private"}
                        </small>
                      )}
                    </div>
                    <ChevronRight />
                  </button>
                ))}
                <div className="skillFocus" aria-live="polite">
                  <b>
                    {row.name} ·{" "}
                    {delta == null
                      ? row.score === null
                        ? "No evidence yet"
                        : "Score recorded"
                      : delta === 0
                        ? "At the average"
                        : Math.abs(delta) +
                          " " +
                          (Math.abs(delta) === 1 ? "point" : "points") +
                          (delta > 0 ? " above" : " below") +
                          " average"}
                  </b>
                  {average != null && (
                    <small>
                      Group average {average}/{row.max} ·{" "}
                      {standing(row.comparison!.rank, row.comparison!.count)}
                    </small>
                  )}
                  <p>{exercises[row.name] ?? exercises[skill]}</p>
                  <button
                    onClick={() =>
                      go(
                        "coach",
                        "Help me plan a 20-minute exercise for " +
                          row.name +
                          ". " +
                          (exercises[row.name] ?? exercises[skill]),
                      )
                    }
                  >
                    <Sparkles /> Practice with Coach <ArrowUpRight />
                  </button>
                </div>
              </article>
              <details className="panel rankRules">
                <summary>How is my rank calculated?</summary>
                <p>
                  {career
                    ? sample
                      ? "Sample checks compare each person’s best active result in this path. This group is separate from verified assessments."
                      : "Your best active, opted-in result is compared with others on the same career path and assessment version. Practice, interviews and job-specific ratings stay separate."
                    : "Your score is the sum of each scored skill multiplied by its weight, divided by the scored weights. Missing evidence stays unscored. Overall rankings compare the same scored skills and evidence type. Each skill has its own group."}
                </p>
                {entry && job && entry.coverage > 0 && (
                  <p>
                    (
                    {entry.scores
                      .map((v, i) =>
                        v == null ? null : v + " × " + job.weights[i],
                      )
                      .filter(Boolean)
                      .join(" + ")}
                    ) ÷ {entry.coverage} ≈ {score}
                  </p>
                )}
                <p>
                  Ranks and rounded averages include you and appear from 10
                  people. Ranks are provisional until 50 and shown as
                  percentages from 100. Equal scores share a rank. Employers
                  make hiring decisions.
                </p>
              </details>
            </div>
            <aside className="stack">
              <section className="actionCard stack">
                <small>✳ &nbsp; NEXT STEP</small>
                <h2>
                  {score == null
                    ? career
                      ? "Build your evidence"
                      : "Prepare your evidence"
                    : "Focus on " + rows[priority].name}
                </h2>
                <p>
                  {score === null
                    ? career
                      ? "Complete a " +
                        skill +
                        " assessment to begin. Your practice stays private."
                      : "Check the published criteria. Your recruiter can score additional skills during screening."
                    : rows.length === 1
                      ? "Try the exercise and compare your next attempt with this result."
                      : "Start with your lowest scored percentage. Select any skill to see a practice exercise."}
                </p>
                <button
                  onClick={() =>
                    career ? go("passport") : go("tracker", entry!.job)
                  }
                >
                  {career ? "Skills Passport" : "View application"}{" "}
                  <ArrowUpRight />
                </button>
              </section>
              <section className="panel stack feedbackLog">
                <h3>
                  <MessageCircle />{" "}
                  {career ? "Assessment feedback" : "Employer feedback"}
                </h3>
                {career ? (
                  <>
                    {sample ? (
                      <p>
                        Sample results show your score only. Complete a reviewed
                        assessment for written feedback.
                      </p>
                    ) : (
                      <p>
                        {credential?.note ||
                          records[0]?.note ||
                          (records[0]
                            ? "Latest assessment · " + records[0].status
                            : "No assessment feedback yet.")}
                      </p>
                    )}
                    {result && (
                      <small>
                        Valid until{" "}
                        {date(
                          +validUntil(
                            credential?.reused?.taken ?? result.taken,
                          ),
                        )}
                      </small>
                    )}
                    <small>
                      Career rankings cover the standardized {skill} assessment
                      for this path. Other skills are scored within individual
                      jobs.
                    </small>
                  </>
                ) : (
                  <>
                    {notes.length ? (
                      notes.map(([title, text], i) => (
                        <div key={i}>
                          <small>{title}</small>
                          <p>{text}</p>
                        </div>
                      ))
                    ) : (
                      <p>{entry!.update || "No written feedback yet."}</p>
                    )}
                    {pending && <small>Response due {date(pending)}</small>}
                  </>
                )}
              </section>
            </aside>
          </div>
        </>
      )}
    </section>
  );
}
