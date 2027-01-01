import { useState } from "react";
import { Reasons } from "./assist";
function calendar(id: string, time: string) {
  const stamp = (d: number) =>
    new Date(d)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const start = Date.parse(time);
  const content = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Open Hire//Interview//EN",
    "BEGIN:VEVENT",
    "UID:" + id + "@openhire",
    "SUMMARY:Open Hire interview",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(start),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  return "data:text/calendar;charset=utf-8," + encodeURIComponent(content);
}
import { CalendarDays, ClipboardList } from "lucide-react";
import { Entry } from "../shared/catalog";
import { useApp, Input, Note, date } from "./ui";

function RoundReview({
  e,
  s,
}: {
  e: Entry;
  s: import("../shared/catalog").Stage;
}) {
  const { data, run, busy } = useApp(),
    employer = data.me?.role === "employer";
  if (employer && !s.review) return null;
  return (
    <details open={!!s.review}>
      <summary>
        {s.kind} ·{" "}
        {s.answer
          ? "Review resolved"
          : s.review
            ? "Review due " + date(s.reviewDue!)
            : "Request a review"}
      </summary>
      {s.review && <p>{s.review}</p>}
      {s.originalOutcome && (
        <small>Original decision · {s.originalOutcome}</small>
      )}
      {s.answer ? (
        <p>{s.answer}</p>
      ) : (
        (employer || !s.review) && (
          <form
            className="stack"
            onSubmit={(ev) => {
              ev.preventDefault();
              const f = new FormData(ev.currentTarget);
              void run(employer ? "stageAnswer" : "stageReview", {
                id: e.id,
                stage: s.id,
                message: f.get("message"),
                advance: f.has("advance"),
              });
            }}
          >
            <Note
              name="message"
              maxLength={1000}
              title={
                employer
                  ? "Explain your review and any correction"
                  : "Which evidence was overlooked or misread?"
              }
            />
            {employer && !e.withdrawn && s.outcome === "Declined" && (
              <label>
                <input type="checkbox" name="advance" /> Advance after
                correction
              </label>
            )}
            <button disabled={busy}>
              {employer ? "Resolve review" : "Submit evidence"}
            </button>
          </form>
        )
      )}
    </details>
  );
}
export function Rounds({ e }: { e: Entry }) {
  const { data, run, busy } = useApp();
  const employer = data.me?.role === "employer";
  const [kind, choose] = useState("Interview");
  const [offer, setOffer] = useState(false);
  const stages = e.stages || [],
    last = stages.at(-1);
  if (e.status !== "Shortlisted") return null;
  if (e.withdrawn)
    return (
      <>
        {stages
          .filter((s) => s.review)
          .map((s) => (
            <RoundReview key={s.id} e={e} s={s} />
          ))}
      </>
    );
  function send(action: string, fields: Record<string, unknown> = {}) {
    return run(action, { ...fields, id: e.id, stage: last?.id });
  }
  const ready =
    !last || last.outcome === "Advance" || last.outcome === "Reschedule";
  return (
    <section className="stack rounds">
      {stages.map((s, i) => (
        <div className="inset stack" key={s.id}>
          <div className="between">
            <b>
              {s.kind === "Interview" ? <CalendarDays /> : <ClipboardList />}{" "}
              {s.kind} · Round {i + 1}
            </b>
            <small>{date(s.created)}</small>
          </div>
          {s.time && (
            <b>
              {new Date(s.time).toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Kolkata",
              })}{" "}
              IST
            </b>
          )}
          {s.accepted && s.time && !s.outcome && (
            <a href={calendar(s.id, s.time)} download="interview.ics">
              Add confirmed interview to calendar
            </a>
          )}
          <p>{s.prompt}</p>
          {s.questions?.map(
            (question, i) =>
              (employer || s.answers) && (
                <div key={i}>
                  <b>
                    {i + 1}. {question}
                  </b>
                  {s.answers && <p className="bubble">{s.answers[i]}</p>}
                </div>
              ),
          )}
          {s.submission && (
            <>
              <small>
                {s.kind === "Interview"
                  ? "Rescheduling request"
                  : "Submitted work"}
              </small>
              <p className="bubble">{s.submission}</p>
            </>
          )}
          {s.outcome ? (
            <>
              <b>
                {s.outcome === "Reschedule" ? "New time requested" : s.outcome}
              </b>
              {s.feedback && <p>{s.feedback}</p>}
              {s.feedback && <RoundReview e={e} s={s} />}
            </>
          ) : s.due ? (
            <>
              <b>
                {Date.parse(s.due) < Date.now()
                  ? "Feedback overdue since "
                  : "Feedback due by "}
                {date(s.due)}
              </b>
              {employer && (
                <form
                  className="stack"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    const fields = new FormData(ev.currentTarget);
                    void send("evaluate", {
                      ...Object.fromEntries(fields),
                      reasons: Object.fromEntries(
                        Array.from(fields.entries())
                          .filter(([k]) => k.startsWith("why-"))
                          .map(([k, v]) => [k.slice(4), v]),
                      ),
                    });
                  }}
                >
                  <label>
                    Stage outcome
                    <select
                      name="outcome"
                      defaultValue=""
                      required
                      onChange={(ev) => setOffer(ev.target.value === "Offer")}
                    >
                      <option disabled value="">
                        Select a decision
                      </option>
                      <option>Advance</option>
                      <option>Offer</option>
                      <option>Declined</option>
                    </select>
                  </label>
                  <Note
                    title="What went well and what could improve?"
                    name="message"
                    maxLength={2000}
                  />
                  {offer && <Reasons entry={e} offer />}
                  <small>
                    Offer records a hiring outcome. Arrange formal terms
                    separately.
                  </small>
                  <button disabled={busy} className="black">
                    Send stage feedback
                  </button>
                </form>
              )}
            </>
          ) : s.kind === "Assignment" ? (
            employer ? (
              <small>Waiting for a submission</small>
            ) : (
              <form
                className="stack"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const f = new FormData(ev.currentTarget);
                  void send("complete", {
                    message: f.get("message"),
                    answers: f.getAll("answer"),
                  });
                }}
              >
                <Note title="Your response" maxLength={2000} name="message" />
                {s.questions?.map((question, i) => (
                  <Note
                    key={i}
                    title={question}
                    name="answer"
                    minLength={1}
                    maxLength={1200}
                  />
                ))}
                <small>
                  Share only with this employer. Feedback is due within five
                  days.
                </small>
                <button disabled={busy} className="black">
                  Submit work
                </button>
              </form>
            )
          ) : (
            <>
              {s.accepted ? (
                <>
                  <small>Interview confirmed</small>
                  {Date.parse(s.time!) <= Date.now() && (
                    <button
                      className="white"
                      disabled={busy}
                      onClick={() => send("complete")}
                    >
                      Mark interview completed
                    </button>
                  )}
                </>
              ) : employer ? (
                <small>Waiting for confirmation</small>
              ) : (
                <button
                  className="black"
                  disabled={busy}
                  onClick={() => send("accept")}
                >
                  Confirm interview
                </button>
              )}
              {!employer && (
                <details>
                  <summary>Request another time</summary>
                  <form
                    className="stack"
                    onSubmit={(ev) => {
                      ev.preventDefault();
                      void send(
                        "reschedule",
                        Object.fromEntries(new FormData(ev.currentTarget)),
                      );
                    }}
                  >
                    <Note
                      title="Suggest an alternative time in IST"
                      name="message"
                    />
                    <button className="white" disabled={busy}>
                      Request a change
                    </button>
                  </form>
                </details>
              )}
            </>
          )}
        </div>
      ))}
      {employer && ready && (
        <details key={stages.length}>
          <summary>Invite to interview or custom assessment</summary>
          <form
            className="stack"
            onSubmit={(ev) => {
              ev.preventDefault();
              const f = new FormData(ev.currentTarget);
              void send("invite", {
                kind,
                questions: String(f.get("questions") || "")
                  .split("\n")
                  .map((q) => q.trim())
                  .filter(Boolean),
                time:
                  kind === "Interview"
                    ? new Date(f.get("time") + "+05:30").toISOString()
                    : undefined,
                message: f.get("message"),
              });
            }}
          >
            <label>
              Round type
              <select value={kind} onChange={(ev) => choose(ev.target.value)}>
                <option>Interview</option>
                <option value="Assignment">Custom assessment</option>
              </select>
            </label>
            {kind === "Interview" && (
              <Input
                title="Date and time in India (IST)"
                name="time"
                type="datetime-local"
              />
            )}
            <Note
              key={kind}
              title={
                kind === "Interview"
                  ? "Meeting details and preparation"
                  : "Task, evaluation criteria and expected effort"
              }
              maxLength={2000}
              name="message"
            />
            {kind === "Assignment" && (
              <Note
                title="Custom questions · up to five, one per line"
                name="questions"
                required={false}
                minLength={0}
                maxLength={1504}
                placeholder="What would you test first?"
              />
            )}
            <small>
              Feedback is due five days after completion. This round does not
              affect the candidate’s career ranking.
            </small>
            <button className="black" disabled={busy}>
              Send invitation
            </button>
          </form>
        </details>
      )}
    </section>
  );
}
