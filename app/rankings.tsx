import { useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  LockKeyhole,
  Trophy,
  BriefcaseBusiness,
  GraduationCap,
  ChevronRight,
  Sparkles,
  MessageCircle,
} from "lucide-react";
import {
  best,
  Comparison,
  paths,
  skillSets,
  preferencesFor,
  standing,
  currentStatus,
  nextDue,
  validUntil,
} from "../shared/catalog";
import { active } from "../shared/platform";
import { useApp, date, Blank } from "./ui";

const exercises: Record<string, string> = {
  JavaScript:
    "Build a search filter for a list of roles. Test empty queries, duplicate titles and mixed case.",
  React:
    "Build a saved-jobs list. Show loading, empty and error states, then test keyboard navigation.",
  Debugging:
    "Reproduce a stale search result. Trace the requests, fix the race and add a regression test.",
  SQL: "Calculate weekly revenue by customer. Check null prices and duplicate orders against a hand-counted sample.",
  Spreadsheets:
    "Create a pivot table for weekly sales. Reconcile its totals against the source rows and flag blanks.",
  "Data visualization":
    "Plot monthly retention by cohort. Label the denominator and explain one unusual change.",
  Requirements:
    "Turn a vague checkout request into two measurable acceptance tests and one failure case.",
  "Process mapping":
    "Map a refund from request to payment. Mark handoffs, delays and one exception.",
  Campaigns:
    "Draft an A/B test with one changed variable. Define the audience, metric and stopping rule.",
  SEO: "Audit one page against a search query. Rewrite its title and measure the change in click-through rate.",
  Analytics:
    "Calculate conversion by channel and check whether traffic mix explains the difference.",
  Prospecting:
    "Choose three potential accounts and write a relevant opening question for each.",
  Communication:
    "Record a short discovery call. Summarize the buyer’s problem and agree on a concrete next step.",
  CRM: "Create a sample pipeline with owners, follow-up dates and exit criteria for every stage.",
  Correctness:
    "Check your answer against a hand-worked example. Correct each mismatch and explain why it happened.",
  Reasoning:
    "State your assumptions, compare two approaches and explain why your choice fits the constraints.",
  Validation:
    "Test a normal case, a boundary and a failure. Write the expected outcome before checking your work.",
};
type Row = {
  name: string;
  score: number | null;
  max: number;
  comparison?: Comparison;
  label: string;
};
function rankText(c?: Comparison) {
  if (!c?.rank || c.count < 10) return "Pending";
  return c.count < 100
    ? "#" + c.rank
    : standing(c.rank, c.count).split(" · ")[0];
}
