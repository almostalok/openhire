import { useState } from "react";
import { Bell, ChevronRight } from "lucide-react";
import { Entry, currentStatus, nextDue, day } from "../shared/catalog";
import { useApp, Sheet, date, Mark } from "./ui";

export function Updates({ visit }: { visit: (entry: Entry) => void }) {
  const { data, run, busy } = useApp();
  const [visible, set] = useState(false);
  const team = data.me?.role === "employer";
  const now = Date.now();
  const rows = data.entries
    .map((e) => {
      const j = data.jobs.find((j) => j.id === e.job)!;
      const due = nextDue(e);
      const stage = e.stages?.at(-1);
      const near = due && Date.parse(due) <= now + day;
      const revised = (j.revisions?.length ?? 0) > (e.revision ?? 0);
      const labels: string[] = [];
      if (due)
        labels.push(
          (Date.parse(due) < now
            ? "Overdue · "
            : near
              ? "Due within 24 hours · "
              : "Due ") + date(due),
        );
      if (e.review && !e.answer) labels.push("Factual review pending");
      if (revised && !team) labels.push("Criteria changed");
      if (e.update && !e.note && !team) labels.push("Screening update");
      if (stage?.kind === "Interview" && !stage.outcome && !stage.due)
        labels.push(
          stage.accepted
            ? "Confirmed · " + date(stage.time!)
            : "Awaiting confirmation",
        );
      if (e.messages?.length) labels.push(e.messages.length + " chat messages");
      const action =
        near ||
        (!team && stage && !stage.due && !stage.outcome && !stage.accepted) ||
        (team && stage?.outcome === "Reschedule");
      return { j, e, labels, action, due };
    })
    .sort(
      (a, b) =>
        Number(!!b.action) - Number(!!a.action) ||
        (a.due || "z").localeCompare(b.due || "z"),
    );
  return (
    <>
      <button
        className="circle refresh alerts"
        aria-label="Application updates"
        onClick={() => {
          set(true);
          void run("state");
        }}
      >
        <Bell />
        {(rows.some((r) => r.action) || !!data.notices?.length) && <i />}
      </button>
      {visible && (
        <Sheet close={() => set(false)}>
          <h2>Application updates</h2>
          {!!data.notices?.length && (
            <details open>
              <summary>{data.notices.length} unread updates</summary>
              {data.notices.map((n) => (
                <p key={n.id}>
                  {n.kind} · {date(n.created)}
                </p>
              ))}
              <button className="link" onClick={() => run("read")}>
                Mark all read
              </button>
            </details>
          )}
          <small>
            {busy
              ? "Checking for updates…"
              : "Upcoming deadlines and activity across your roles · IST"}
          </small>
          {!rows.length && (
            <p>Updates will appear here when you have an application.</p>
          )}
          {rows.map(({ j, e, labels, action }) => (
            <button
              key={e.id}
              className={"jumpCard alertRow" + (action ? " urgent" : "")}
              onClick={() => {
                set(false);
                visit(e);
              }}
            >
              <Mark j={j} />
              <span>
                <b>
                  {team ? e.alias : j.company} · {j.title}
                </b>
                <small>{currentStatus(e)}</small>
                {labels.map((l) => (
                  <small key={l}>{l}</small>
                ))}
              </span>
              <ChevronRight />
            </button>
          ))}
        </Sheet>
      )}
    </>
  );
}
