import { useState, type ReactNode, type FormEvent } from "react";
import {
  day,
  Job,
  Entry,
  paths,
  standing,
  skillSets,
  validUntil,
} from "../shared/catalog";
import {
  Credential,
  active,
  challenges,
  tiers,
  reusable,
  assessmentVersion,
} from "../shared/platform";
import { useApp, Note, Input, date, Sheet } from "./ui";

export function Exam({ path }: { path: number }) {
  const { data, run, busy, go } = useApp();
  const list = (data.credentials || []).filter((c) => c.path === path);
  const latest = list[0];
  const next = latest ? Date.parse(latest.taken) + 30 * day : 0;
  const prompts = challenges[path];
  const source = data.credentials?.find((c) => reusable(c, path));
  const [reuse, chooseReuse] = useState(false);
  const [open, set] = useState(false);
  return (
    <details>
      <summary>Reviewed assessment · {skillSets[path][0]}</summary>
      <div className="stack">
        <small>
          Entry level · 20 minutes · 40 points for two numerical questions, 60
          for a human review of your work. Retake after 30 days. Results expire
          after 12 months. Only validated standards earn verified status.
        </small>
        {data.me?.demo ? (
          <button className="white" onClick={() => go("join")}>
            Create a personal account for review
          </button>
        ) : (
          <button
            className="black"
            disabled={
              next > Date.now() ||
              ["Pending", "Disputed"].includes(latest?.status)
            }
            onClick={() => set(true)}
          >
            {latest && ["Pending", "Disputed"].includes(latest.status)
              ? "Review pending"
              : next > Date.now()
                ? "Retake " + date(next)
                : "Start assessment"}
          </button>
        )}
        {list.map((c) => (
          <div className="inset stack" key={c.id}>
            <b>
              {c.status} · {date(c.taken)} · {c.version}
            </b>
            {c.score != null && (
              <>
                <b>
                  {c.score}/100{" "}
                  {c.prior != null ? "· Previously " + c.prior : ""}
                </b>
                <small>
                  Objective {c.objective}/40 · Human review{" "}
                  {c.rubric?.join(" + ")}/60 · Valid until{" "}
                  {date(+validUntil(c.reused?.taken ?? c.taken))}
                  {c.reused &&
                    " · Includes conversion evidence from " +
                      paths[c.reused.from]}
                </small>
                <p>{c.note}</p>
              </>
            )}
            {["Pending", "Disputed"].includes(c.status) && (
              <small>Platform review · Next update due {date(c.due)}</small>
            )}
            {c.score != null && !c.dispute && (
              <details>
                <summary>Dispute result</summary>
                <form
                  className="stack"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    void run("dispute", {
                      id: c.id,
                      note: new FormData(ev.currentTarget).get("note"),
                    });
                  }}
                >
                  <Note title="Identify the evidence to review" name="note" />
                  <button className="black" disabled={busy}>
                    Request moderation
                  </button>
                </form>
              </details>
            )}
            {active(c) && (
              <>
                <label className="agree">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={c.market}
                    onChange={(ev) =>
                      run("market", { id: c.id, share: ev.target.checked })
                    }
                  />{" "}
                  Include in private career comparisons
                </label>
                {c.market && c.count != null && (
                  <small>
                    {standing(c.rank!, c.count)} · Open Hire entry cohort
                  </small>
                )}
              </>
            )}
          </div>
        ))}
      </div>
      {open && (
        <Sheet close={() => set(false)}>
          <h2>{paths[path]}</h2>
          <small>
            {assessmentVersion(path)} · Use your own work. Leave out personal
            details.
          </small>
          <form
            className="stack"
            onSubmit={async (ev) => {
              ev.preventDefault();
              const f = new FormData(ev.currentTarget);
              if (
                await run("verifyWork", {
                  path,
                  answers: [Number(f.get("a")), Number(f.get("b"))],
                  reuse: reuse ? source?.id : undefined,
                  response: f.get("response"),
                })
              )
                set(false);
            }}
          >
            <Input title={prompts[0]} name="a" type="number" step="any" />
            {source && (
              <label className="agree">
                <input
                  type="checkbox"
                  checked={reuse}
                  onChange={(e) => chooseReuse(e.target.checked)}
                />
                Reuse my identical conversion task from {paths[source.path]}.
                This result will expire on {date(+validUntil(source.taken))}{" "}
                with that evidence.
              </label>
            )}
            {(!reuse || !source) && (
              <Input title={prompts[1]} name="b" type="number" step="any" />
            )}
            <small>
              Only identical verified tasks can carry over. This career requires
              its own work sample.
            </small>
            <Note
              title={prompts[2]}
              name="response"
              minLength={50}
              maxLength={4000}
            />
            <small>
              The moderator checks correctness, reasoning and validation. Each
              is worth 20 points.
            </small>
            <button className="black" disabled={busy}>
              Submit for review
            </button>
          </form>
        </Sheet>
      )}
    </details>
  );
}
