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
