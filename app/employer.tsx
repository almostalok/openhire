import { Rounds } from "./rounds";
import { Assist, Reasons } from "./assist";
import { Evidence } from "./platform";
import { currentStatus, nextDue } from "../shared/catalog";
import { useState } from "react";
import { RoleTools, Audit, Update, Changes } from "./accountability";
import { ShieldCheck, Plus, ChevronRight, ArrowUpRight } from "lucide-react";
import {
  Entry,
  Job,
  paths,
  skillSets,
  standard,
  range,
  validWeights,
} from "../shared/catalog";
import { useApp, Blank, Sheet, Input, Note, Heading, date } from "./ui";
import { Score, Deadline, Thread } from "./candidate";
function Funnel({ entries }: { entries: Entry[] }) {
  const times = entries
    .filter((e) => e.responded)
    .map((e) => Date.parse(e.responded!) - Date.parse(e.created))
    .sort((x, y) => x - y);
  const median = times.length
    ? (times[Math.floor((times.length - 1) / 2)] +
        times[Math.floor(times.length / 2)]) /
      7200000
    : null;
  return (
    <details>
      <summary>Hiring metrics · {entries.length} applications</summary>
      <p>
        {entries.filter((e) => e.status === "Shortlisted").length} shortlisted ·{" "}
        {entries.filter((e) => e.stages?.some((s) => s.accepted)).length}{" "}
        confirmed interviews ·{" "}
        {entries.filter((e) => currentStatus(e) === "Offer").length} offers ·{" "}
        {entries.filter((e) => e.withdrawn).length} withdrawn
      </p>
      <p>
        {median === null
          ? "No screening decisions yet"
          : "Median time to screening decision · " +
            median.toFixed(1) +
            " hours"}{" "}
        ·{" "}
        {
          entries.filter((e) => Date.parse(nextDue(e) || "") < Date.now())
            .length
        }{" "}
        overdue
      </p>
    </details>
  );
}
export function Applicants({ target }: { target: string }) {
  const { data, go, run } = useApp();
  const [selected, compare] = useState<string[]>([]);
  const [focus, select] = useState(
      data.entries.find((e) => e.id === target)?.job ?? "",
    ),
    [q, search] = useState(""),
    [years, set] = useState(""),
    [budget, filter] = useState(false),
    [id, pick] = useState(target);
  const j = data.jobs.find((j) => j.id === focus) || data.jobs[0];
  const [queue, setQueue] = useState("All");
  const [order, sortBy] = useState("due");
  const [minimum, setMinimum] = useState("");
  const matches = data.entries.filter(
    (e) =>
      e.job === j?.id &&
      q
        .toLowerCase()
        .split(",")
        .every((term) =>
          e.profile.skills.toLowerCase().includes(term.trim()),
        ) &&
      (!minimum || (e.score != null && e.score >= Number(minimum))) &&
      e.profile.years >= Number(years) &&
      (!budget || e.match === "Within budget"),
  );
  const groups = [
    "All",
    "To review",
    "Appeals",
    "Shortlisted",
    "Rounds",
    "Offer",
    "Declined",
  ];
  const inQueue = (e: Entry, k: string) =>
    k === "All" ||
    (k === "Appeals"
      ? (!!e.review && !e.answer) ||
        !!e.stages?.some((s) => s.review && !s.answer)
      : k === "To review"
        ? !!nextDue(e)
        : k === "Rounds"
          ? ["Assignment", "Interview", "Feedback due", "Reschedule"].includes(
              currentStatus(e),
            )
          : currentStatus(e) === k);
  const list = matches
    .filter((e) => inQueue(e, queue))
    .sort((a, b) =>
      order === "score"
        ? (b.score ?? -1) - (a.score ?? -1)
        : order === "years"
          ? b.profile.years - a.profile.years
          : order === "due"
            ? (nextDue(a) || "z").localeCompare(nextDue(b) || "z")
            : (b.scores[Number(order)] ?? -1) - (a.scores[Number(order)] ?? -1),
    );
  const current = matches.find((e) => e.id === id);
  return (
    <section className="desk recruiting">
      <div className="pageTitle">
        <h1>Applicants</h1>
        <button className="black" onClick={() => go("post")}>
          <Plus /> Post a job
        </button>
      </div>
      {!j ? (
        <Blank>Create your first role to start receiving applications.</Blank>
      ) : (
        <>
          <div className="roleSelect">
            <select
              aria-label="Role"
              value={j.id}
              onChange={(e) => {
                select(e.target.value);
                compare([]);
                setQueue("All");
                pick("");
              }}
            >
              {data.jobs.map((j) => (
                <option value={j.id} key={j.id}>
                  {j.title} · {j.company} · {range(j)}
                </option>
              ))}
            </select>
            <button
              className="white"
              onClick={() => run("pause", { id: j.id, paused: !j.paused })}
            >
              {j.paused ? "Reopen intake" : "Pause intake"}
            </button>
          </div>
          <div className="pipeline">
            {["All", "To review", "Shortlisted", "Offer"].map((k) => (
              <button
                key={k}
                aria-pressed={queue === k}
                onClick={() => setQueue(k)}
              >
                <span>
                  {k === "All" ? "Applications" : k === "Offer" ? "Offers" : k}
                  <ArrowUpRight />
                </span>
                <b>{matches.filter((e) => inQueue(e, k)).length}</b>
              </button>
            ))}
          </div>
          <div className="rosterTools">
            <RoleTools key={j.id + "-" + (j.revisions?.length ?? 0)} j={j} />
            <Funnel entries={data.entries.filter((e) => e.job === j.id)} />

            <details>
              <summary>Compare applicants · {selected.length}/5</summary>
              {list
                .filter((a) => !a.withdrawn)
                .map((a) => (
                  <label key={a.id} className="agree">
                    <input
                      type="checkbox"
                      disabled={
                        selected.length >= 5 && !selected.includes(a.id)
                      }
                      checked={selected.includes(a.id)}
                      onChange={(ev) =>
                        compare(
                          ev.target.checked
                            ? [...selected, a.id]
                            : selected.filter((i) => i !== a.id),
                        )
                      }
                    />
                    {a.alias} · {a.profile.skills}
                  </label>
                ))}
              {selected.length >= 2 && (
                <Assist
                  key={selected.join(",")}
                  path={j.path}
                  ids={selected}
                  tasks={["compare"]}
                />
              )}
            </details>
          </div>
          <div className="bar scoutFilters">
            <input
              placeholder="Skills, e.g. SQL, Python"
              aria-label="Skill"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <input
              aria-label="Minimum years"
              placeholder="Min. years"
              type="number"
              min="0"
              value={years}
              onChange={(e) => set(e.target.value)}
            />
            <label className="agree">
              <input
                type="checkbox"
                checked={budget}
                onChange={(e) => filter(e.target.checked)}
              />
              Within budget
            </label>
            <input
              type="number"
              aria-label="Minimum score"
              min="0"
              max="100"
              value={minimum}
              onChange={(e) => setMinimum(e.target.value)}
              placeholder="Min. score"
            />
            <select
              aria-label="Sort applicants"
              value={order}
              onChange={(e) => sortBy(e.target.value)}
            >
              <option value="due">Feedback due first</option>
              <option value="score">Highest score</option>
              <option value="years">Most experience</option>
              {j.skills.map((s, i) => (
                <option key={s} value={i}>
                  Best in {s}
                </option>
              ))}
            </select>
          </div>
          <div className="chips choice queues">
            {groups.map((k) => (
              <button
                key={k}
                className={queue === k ? "active" : ""}
                aria-pressed={queue === k}
                onClick={() => setQueue(k)}
              >
                {k} · {matches.filter((e) => inQueue(e, k)).length}
              </button>
            ))}
          </div>
          <small>
            <ShieldCheck /> {list.length} applicants · Identity hidden until
            shortlisting
          </small>
          {!list.length && (
            <Blank>
              No applications match this view.
              <button
                onClick={() => {
                  setQueue("All");
                  search("");
                  set("");
                  filter(false);
                }}
              >
                Reset filters
              </button>
            </Blank>
          )}
          <div className="applicants">
            <div className="listLabels">
              <span>Candidate</span>
              <span>Skills & experience</span>
              <span>Stage & score</span>
              <span>Pay & evidence</span>
              <span>Deadline</span>
            </div>
            {list.map((e) => (
              <button
                key={e.id}
                className="panel stack"
                onClick={() => pick(e.id)}
              >
                <div className="between">
                  <h3>{e.alias}</h3>
                  <ChevronRight />
                </div>
                <small>
                  {e.profile.skills} · {e.profile.years} yrs
                </small>
                <div className="between">
                  <b>
                    {e.review && !e.answer
                      ? "Review requested"
                      : currentStatus(e)}
                  </b>
                  {e.score !== null ? e.score + "/100" : "Pending"}
                </div>
                <small>
                  {e.match} · {e.coverage}% coverage
                </small>
                {nextDue(e) ? <Deadline due={nextDue(e)!} /> : <small>—</small>}
              </button>
            ))}
          </div>
          {current && <Screen e={current} j={j} close={() => pick("")} />}
        </>
      )}
    </section>
  );
}
function Screen({ j, e, close }: { j: Job; e: Entry; close: () => void }) {
  const { run, busy } = useApp();
  const [correct, setCorrect] = useState(false);
  const [decision, selectDecision] = useState("");
  return (
    <Sheet close={close}>
      <div className="reviewTop">
        <small>
          {e.email ? "SHORTLISTED PROFILE" : "BLIND REVIEW"} / {j.title}
        </small>
        <h2>{e.alias}</h2>
        <span>{e.status}</span>
      </div>
      <div className="reviewGrid">
        <div className="stack">
          <h3>Applicant evidence</h3>
          {e.email && (
            <small>
              {e.profile.name} · {e.email}
            </small>
          )}
          <small>
            {e.profile.skills} · {e.profile.years} yrs · {e.match}
          </small>
          <p>{e.profile.project}</p>
          <Score entry={e} j={j} />
          <Evidence entry={e} job={j} />
        </div>
        <div className="stack reviewActions">
          <h3>Review & feedback</h3>
          {!e.withdrawn && (
            <Assist
              path={j.path}
              ids={[e.id]}
              tasks={["feedback", "interview"]}
            />
          )}
          <Changes j={j} e={e} />
          <Audit j={j} e={e} />
          {!e.note && !e.update && !e.withdrawn && <Update e={e} />}
          {e.note && (
            <>
              <b>{e.status}</b>
              <p className="bubble mine">{e.note}</p>
            </>
          )}
          {e.review && <p className="bubble">{e.review}</p>}
          {e.answer && <p className="bubble mine">{e.answer}</p>}
          <Rounds e={e} />
          {!e.withdrawn && (
            <>
              <Thread e={e} j={j} />
            </>
          )}
          {((!e.withdrawn && !e.note) || (e.review && !e.answer)) && (
            <form
              className="stack"
              onSubmit={async (ev) => {
                ev.preventDefault();
                const f = new FormData(ev.currentTarget);
                if (
                  await run(e.review ? "answer" : "decision", {
                    id: e.id,
                    correct,
                    reasons: Object.fromEntries(
                      Array.from(f.entries())
                        .filter(([k]) => k.startsWith("why-"))
                        .map(([k, v]) => [k.slice(4), v]),
                    ),
                    status: f.get("status"),
                    ratings: [1, 2].map((i) =>
                      f.get(String(i)) ? Number(f.get(String(i))) : null,
                    ),
                    message: f.get("message"),
                  })
                )
                  close();
              }}
            >
              <Deadline due={e.reviewDue || e.due} />
              {e.review && (
                <label className="agree">
                  <input
                    type="checkbox"
                    checked={correct}
                    onChange={(ev) => setCorrect(ev.target.checked)}
                  />
                  Correct scores or promote to shortlist
                </label>
              )}
              {(!e.review || correct) && (
                <>
                  <small>
                    Rate demonstrated skills out of 100. Leave unobserved skills
                    blank.
                  </small>
                  <div className="pair">
                    {j.skills.slice(1).map((s, i) => (
                      <Input
                        key={s}
                        title={s}
                        name={String(i + 1)}
                        defaultValue={e.scores[i + 1] ?? ""}
                        type="number"
                        min={0}
                        max={100}
                        required={false}
                      />
                    ))}
                  </div>
                  <label>
                    Decision
                    <select
                      name="status"
                      required
                      defaultValue={correct ? e.status : ""}
                      onChange={(ev) => selectDecision(ev.target.value)}
                    >
                      <option disabled value="">
                        Choose a decision
                      </option>
                      <option>Shortlisted</option>
                      {e.status !== "Shortlisted" && <option>Declined</option>}
                    </select>
                  </label>
                  {decision === "Shortlisted" && e.status !== "Shortlisted" && (
                    <Reasons entry={e} />
                  )}
                </>
              )}
              <Note
                title={
                  e.review
                    ? "Explain the review outcome"
                    : "Explain your decision and give a next step"
                }
                name="message"
              />
              <button className="black" disabled={busy}>
                Send {e.review ? "response" : "decision"}
              </button>
            </form>
          )}
        </div>
      </div>
    </Sheet>
  );
}
export function PostJob() {
  const { data, run, go, busy } = useApp();
  const [path, choose] = useState(0),
    [intern, set] = useState(false),
    [weights, adjust] = useState(standard);
  const [preview, updatePreview] = useState<Record<string, string>>({});
  const unit = intern ? "₹k/month" : "₹L/year";
  return (
    <section className="desk publisher">
      <div className="pageTitle">
        <h1>Post a job</h1>
        <small>{data.me?.demo ? "Preview only" : "Employer workspace"}</small>
      </div>
      {!data.me?.demo && Date.parse(data.me!.trial) <= Date.now() ? (
        <Blank>
          Trial ended. New applications and postings are paused. Existing cases
          remain available in Applicants.
        </Blank>
      ) : (
        <div className="publishGrid">
          <form
            onInput={(e) =>
              updatePreview(
                Object.fromEntries(
                  Array.from(new FormData(e.currentTarget), ([k, v]) => [
                    k,
                    String(v),
                  ]),
                ),
              )
            }
            className="panel stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (data.me?.demo) return;
              const f = Object.fromEntries(new FormData(e.currentTarget));
              if (
                await run("publish", {
                  ...f,
                  path,
                  intern,
                  weights,
                  low: Number(f.low),
                  high: Number(f.high),
                  bonus: Number(f.bonus),
                  variable: Number(f.variable),
                })
              )
                go("work");
            }}
          >
            <h3>
              <span>01</span> Role details
            </h3>
            <Input title="Job title" name="title" />
            <Assist path={path} key={path} tasks={["criteria"]} />
            <label>
              Career path
              <select value={path} onChange={(e) => choose(+e.target.value)}>
                {paths.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <Note
              title="What will someone do in this role?"
              name="description"
              minLength={20}
            />
            <div className="pair">
              <Input title="City" name="city" />
              <label>
                Work mode
                <select name="mode">
                  <option>Hybrid</option>
                  <option>Remote</option>
                  <option>On-site</option>
                </select>
              </label>
            </div>
            <Input
              title="Experience range"
              name="experience"
              placeholder="0–2 years"
            />
            <h3>
              <span>02</span> Compensation
            </h3>
            <Input
              name="variable"
              title={"Variable pay excluding bonus · " + unit}
              type="number"
              min={0}
              max={1000}
              defaultValue={0}
              step="0.01"
            />
            <label className="agree">
              <input
                type="checkbox"
                checked={intern}
                onChange={(e) => set(e.target.checked)}
              />{" "}
              Internship
            </label>
            <div className="pair">
              <Input
                title={"Min fixed " + unit}
                name="low"
                type="number"
                min="0.01"
                step="0.01"
              />
              <Input
                title={"Max fixed " + unit}
                name="high"
                type="number"
                min="0.01"
                step="0.01"
              />
            </div>
            <Input
              title={"Target bonus " + unit}
              name="bonus"
              type="number"
              min={0}
              defaultValue={0}
              step="0.01"
            />
            <Input title="Benefits" name="benefits" />
            <Input title="Service bond" name="bond" defaultValue="None" />
            <h3>
              <span>03</span> Published skill weights
            </h3>
            <small>
              Adjust each by up to 10 percentage points. Total must be 100%.
            </small>
            {skillSets[path].map((s, i) => (
              <Input
                key={s}
                title={s + " (%)"}
                type="number"
                value={weights[i]}
                min={standard[i] - 10}
                max={standard[i] + 10}
                onChange={(e) =>
                  adjust(weights.map((w, k) => (i === k ? +e.target.value : w)))
                }
              />
            ))}
            <small>Current total · {weights.reduce((a, b) => a + b)}%</small>
            <label className="agree">
              <input required type="checkbox" /> I’ll give every applicant
              feedback within 7 days.
            </label>
            {data.me?.demo ? (
              <>
                <p>
                  Demo changes are temporary. Create an employer workspace to
                  publish a role.
                </p>
                <button
                  type="button"
                  className="black big"
                  disabled={busy}
                  onClick={async () => {
                    if (await run("logout")) go("hire");
                  }}
                >
                  Create workspace
                </button>
              </>
            ) : (
              <button
                className="black big"
                disabled={busy || !validWeights(weights)}
              >
                Publish role
              </button>
            )}
          </form>
          <aside className="roleProof stack">
            <small>
              CANDIDATE PREVIEW / {intern ? "INTERNSHIP" : "FULL-TIME"}
            </small>
            <h2>{preview.title || paths[path]}</h2>
            <p>
              {preview.city || "City"} · {preview.mode || "Hybrid"} ·{" "}
              {preview.experience || "Experience"}
            </p>
            <strong>
              {preview.low || "–"} to {preview.high || "–"} {unit} fixed
            </strong>
            <h3>Leaderboard weights</h3>
            {skillSets[path].map((name, i) => (
              <div key={name}>
                <div className="between">
                  {name}
                  <b>{weights[i]}%</b>
                </div>
                <meter min={0} max={100} value={weights[i]} aria-label={name} />
              </div>
            ))}
            <small aria-live="polite">
              Total {weights.reduce((a, b) => a + b)}% ·{" "}
              {validWeights(weights)
                ? "Ready for scoring"
                : "Adjust weights to total 100% within limits"}
            </small>
            <p>Screening feedback within 7 days</p>
          </aside>
        </div>
      )}
    </section>
  );
}
