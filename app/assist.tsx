import { useState } from "react";
import { useApp, Note } from "./ui";
import { Entry } from "../shared/catalog";
export function Assist({
  path,
  ids = [],
  tasks,
}: {
  path: number;
  ids?: string[];
  tasks: string[];
}) {
  const { data } = useApp();
  const [cloud, set] = useState(false),
    [result, show] = useState<{
      answer: string;
      source: string;
      basis: string[];
    }>(),
    [pending, wait] = useState(false),
    [error, warn] = useState("");
  async function request(task: string) {
    wait(true);
    warn("");
    try {
      const r = await fetch("/api/assistant", {
        method: "POST",
        headers: { "content-type": "application/json", "x-open-hire": "web" },
        body: JSON.stringify({ path, ids, task, cloud }),
      });
      if (!r.ok) throw Error();
      show(await r.json());
    } catch {
      warn("No draft available. Continue manually.");
    } finally {
      wait(false);
    }
  }
  return (
    <details>
      <summary>Hiring assistant</summary>
      <div className="stack">
        <small>
          Check every suggestion against the evidence. Copy only what you
          approve. No automatic decisions or messages.
        </small>
        {data.ai && (
          <label className="agree">
            <input
              type="checkbox"
              checked={cloud}
              onChange={(ev) => set(ev.target.checked)}
            />{" "}
            Use Gemini with recognized skills, job criteria and anonymous scores
          </label>
        )}
        <div className="chips">
          {tasks.map((task) => (
            <button
              key={task}
              type="button"
              disabled={pending}
              onClick={() => request(task)}
            >
              {task === "compare"
                ? "Compare selected"
                : task === "criteria"
                  ? "Draft criteria"
                  : task === "feedback"
                    ? "Draft feedback"
                    : "Interview prompt"}
            </button>
          ))}
        </div>
        {pending && <small>Preparing draft…</small>}
        {error}
        {result && (
          <div className="inset stack">
            <b>{result.source} · Draft</b>
            <p>{result.answer}</p>
            {result.basis.map((s) => (
              <small key={s}>{s}</small>
            ))}
          </div>
        )}
      </div>
    </details>
  );
}
export function Reasons({
  entry: e,
  offer = false,
}: {
  entry: Entry;
  offer?: boolean;
}) {
  const { data } = useApp();
  const higher = data.entries.filter(
    (a) =>
      a.job === e.job &&
      !a.withdrawn &&
      (offer
        ? a.status === "Shortlisted" &&
          !["Declined", "Offer"].includes(a.stages?.at(-1)?.outcome || "")
        : a.status === "Submitted") &&
      a.rank > 0 &&
      a.rank < e.rank &&
      a.scores.every((s, i) => (s == null) === (e.scores[i] == null)) &&
      !!a.credentialState === !!e.credentialState,
  );
  if (!higher.length) return null;
  return (
    <>
      <small>
        Give each higher-ranked applicant you pass over a private, job-related
        reason. Do not identify anyone else.
      </small>
      {higher.map((a) => (
        <Note
          key={a.id}
          title={a.alias + " · " + a.profile.skills}
          name={"why-" + a.id}
          maxLength={600}
        />
      ))}
    </>
  );
}
