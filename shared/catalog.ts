export const paths = [
  "Software development",
  "Data analytics",
  "Business analysis",
  "Digital marketing",
  "Sales",
];
export const skillSets = [
  ["JavaScript", "React", "Debugging"],
  ["SQL", "Spreadsheets", "Data visualization"],
  ["Requirements", "Process mapping", "Spreadsheets"],
  ["Campaigns", "SEO", "Analytics"],
  ["Prospecting", "Communication", "CRM"],
];
export const standard = [40, 35, 25];
export type Revision = {
  at: string;
  reason: string;
  before: number[];
  after: number[];
};
export type Metric = { total: number; timely: number; percent: number | null };
export type History = {
  communication: Metric;
  decision: Metric;
  feedback: { delivered: number; total: number; percent: number | null };
};
export type Stage = {
  review?: string;
  reviewDue?: string;
  answer?: string;
  answered?: string;
  originalOutcome?: string;
  kind: "Interview" | "Assignment";
  id: string;
  prompt: string;
  created: string;
  time?: string;
  accepted?: string;
  submission?: string;
  due?: string;
  completed?: string;
  feedback?: string;
  outcome?: "Advance" | "Offer" | "Declined" | "Reschedule";
  responded?: string;
};
export function nextDue(e: Entry) {
  const stage = e.stages?.at(-1);
  return [
    ...(e.stages || []).map((s) =>
      s.review && !s.answer ? s.reviewDue : null,
    ),
    e.review && !e.answer ? e.reviewDue : null,
    !e.withdrawn && !e.note ? e.due : null,
    !e.withdrawn && stage && !stage.outcome ? stage.due : null,
  ]
    .filter((d): d is string => !!d)
    .sort()[0];
}
export function currentStatus(e: Entry) {
  if (e.withdrawn) return "Withdrawn";
  const last = e.stages?.at(-1);
  if (!last) return e.status;
  if (!last.outcome) return last.due ? "Feedback due" : last.kind;
  return last.outcome === "Advance" ? "Shortlisted" : last.outcome;
}
