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
