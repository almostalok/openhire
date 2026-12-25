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
  const matches = data.entries.filter(
    (e) =>
      e.job === j?.id &&
      e.profile.skills.toLowerCase().includes(q.toLowerCase()) &&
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
    .sort((a, b) => (nextDue(a) || "z").localeCompare(nextDue(b) || "z"));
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
          <div className="bar">
            <input
              placeholder="Filter by skill"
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
