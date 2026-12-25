import { useState } from "react";
import { Clock3, History, SlidersHorizontal, CheckCircle2 } from "lucide-react";
import { Entry, Job, grade, standard, validWeights } from "../shared/catalog";
import { useApp, date, Note, Sheet, Input } from "./ui";

export function RecordCard({ j }: { j: Job }) {
  const h = j.history;
  if (!h) return null;
  return (
    <section className="inset stack accountability">
      <div className="between">
        <b>Employer transparency</b>
        <small>Last 90 days</small>
      </div>
      <div className="pair">
        {(["communication", "decision"] as const).map((k) => {
          const m = h[k];
          return (
            <div key={k}>
              <small>
                {k === "communication" ? "Communication" : "Decisions"}
              </small>
              <strong>
                {m.percent === null
                  ? m.timely + " of " + m.total
                  : m.percent + "%"}
              </strong>
              <small>
                {m.percent === null
                  ? "Limited history"
                  : m.timely + " of " + m.total + " on time"}
              </small>
            </div>
          );
        })}
      </div>
      <details>
        <summary>
          Feedback delivered · {h.feedback.delivered} of {h.feedback.total}
          {h.feedback.percent !== null ? " (" + h.feedback.percent + "%)" : ""}
        </summary>
        <p>
          We count screenings, interviews, assignments and factual reviews due
          in the last 90 days. An on-time update counts for communication. A
          decision with feedback counts for both. Missed deadlines stay in the
          total. Late feedback counts as delivered and the decision stays late.
          Percentages appear after 20 cases.
        </p>
      </details>
    </section>
  );
}
export function Changes({ j, e }: { j: Job; e?: Entry }) {
  const changes = j.revisions?.slice(e?.revision ?? 0) ?? [];
  if (!changes.length) return null;
  return (
    <section className="inset stack changes">
      <b>
        <History /> Criteria changed{e ? " since you applied" : ""}
      </b>
      {changes.map((v, i) => (
        <div key={i}>
          <small>{date(v.at)}</small>
          <p>{v.reason}</p>
          {j.skills.map(
            (s, k) =>
              v.before[k] !== v.after[k] && (
                <div className="between" key={s}>
                  <span>{s}</span>
                  <b>
                    {v.before[k]}% → {v.after[k]}%
                  </b>
                </div>
              ),
          )}
        </div>
      ))}
      {e && (
        <small>
          Your current score and standing use the latest weights. Your response
          deadline stays the same.
        </small>
      )}
    </section>
  );
}
export function RoleTools({ j }: { j: Job }) {
  const { busy, run } = useApp();
  const [edit, show] = useState(false),
    [weights, set] = useState(j.weights);
  return (
    <>
      <div className="between tools">
        <details>
          <summary>Response history</summary>
          <RecordCard j={j} />
        </details>
        {!j.closed && (
          <button className="white" onClick={() => show(true)}>
            <SlidersHorizontal />
            Edit criteria
          </button>
        )}
      </div>
      {j.closed && (
        <p className="notice">
          Intake closed. You can still resolve applications and appeals.
        </p>
      )}
      {edit && (
        <Sheet close={() => show(false)}>
          <h2>Evaluation criteria</h2>
          <p>
            {j.title} · {j.company}
          </p>
          <form
            className="stack"
            onSubmit={async (ev) => {
              ev.preventDefault();
              if (
                await run("revise", {
                  id: j.id,
                  revision: j.revisions?.length ?? 0,
                  reason: new FormData(ev.currentTarget).get("reason"),
                  weights,
                })
              )
                show(false);
            }}
          >
            {j.skills.map((s, i) => (
              <Input
                key={s}
                type="number"
                title={s + " · currently " + j.weights[i] + "%"}
                min={standard[i] - 10}
                max={standard[i] + 10}
                value={weights[i]}
                onChange={(ev) =>
                  set(weights.map((n, k) => (k === i ? +ev.target.value : n)))
                }
              />
            ))}
            <small>
              Total {weights.reduce((a, b) => a + b)}% · Use 100% within 10
              points of each standard weight.
            </small>
            <Note
              name="reason"
              maxLength={600}
              title="Explain the change to all applicants"
            />
            <p>
              Applicants will see the changes in their tracker. Scores and ranks
              will update. Earlier decisions stay on record.
            </p>
            <button
              className="black"
              disabled={
                busy ||
                !validWeights(weights) ||
                weights.every((n, i) => n === j.weights[i])
              }
            >
              Publish changes
            </button>
          </form>
          <Changes j={j} />
        </Sheet>
      )}
    </>
  );
}
export function Audit({ e, j }: { e: Entry; j: Job }) {
  const original = e.original;
  const weights = original?.weights ?? e.decisionWeights;
  const scores = original?.scores ?? e.scores;
  const changed = weights?.some((n, i) => n !== j.weights[i]);
  return (
    <>
      {e.update && (
        <div className="inset stack">
          <small>
            <Clock3 /> Screening update · {date(e.updated!)}
          </small>
          <p>{e.update}</p>
        </div>
      )}
      {weights && (changed || original) && (
        <details className="inset">
          <summary>Original decision · {original?.status ?? e.status}</summary>
          <p>{e.note}</p>
          {j.skills.map((s, i) => (
            <div key={s} className="between">
              {s} · {weights[i]}%<b>{scores[i] ?? "Pending"}</b>
            </div>
          ))}
          <small>
            Original score · {grade(scores, weights).score ?? "Pending"}
          </small>
        </details>
      )}
      {e.answered && (
        <small>
          <CheckCircle2 />{" "}
          {original ? "Corrected after review" : "Review completed"} ·{" "}
          {date(e.answered)}
        </small>
      )}
    </>
  );
}
export function Update({ e }: { e: Entry }) {
  const { run, busy } = useApp();
  return (
    <details>
      <summary>Send a screening update</summary>
      <form
        className="stack"
        onSubmit={async (ev) => {
          ev.preventDefault();
          await run("update", {
            id: e.id,
            message: new FormData(ev.currentTarget).get("message"),
          });
        }}
      >
        <Note name="message" title="What is happening next?" />
        <small>
          This update leaves the original decision deadline in place.
        </small>
        <button disabled={busy} className="white">
          Send update
        </button>
      </form>
    </details>
  );
}
