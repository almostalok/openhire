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
