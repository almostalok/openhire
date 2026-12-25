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
export function historyFor(
  cases: {
    due: string;
    responded?: string;
    updated?: string;
    reviewDue?: string;
    answered?: string;
  }[],
  now = Date.now(),
): History {
  const all = cases
    .flatMap((c) => [
      c,
      ...(c.reviewDue
        ? [{ due: c.reviewDue, responded: c.answered, updated: undefined }]
        : []),
    ])
    .filter(
      (c) => Date.parse(c.due) <= now && Date.parse(c.due) > now - 90 * day,
    );
  function measure(includeUpdates: boolean) {
    const timely = all.filter((c) =>
      [c.responded, includeUpdates && c.updated].some(
        (t) => t && Date.parse(t) <= Date.parse(c.due),
      ),
    ).length;
    return {
      total: all.length,
      timely,
      percent:
        all.length >= 20 ? Math.round((timely * 100) / all.length) : null,
    };
  }
  const delivered = all.filter(
    (c) => c.responded && Date.parse(c.responded) <= now,
  ).length;
  return {
    communication: measure(true),
    decision: measure(false),
    feedback: {
      delivered,
      total: all.length,
      percent:
        all.length >= 20 ? Math.round((100 * delivered) / all.length) : null,
    },
  };
}
export function openForIntake(
  trial: string | null,
  demo: boolean,
  now = Date.now(),
) {
  return demo || (!!trial && Date.parse(trial) > now);
}
export type Job = {
  verified?: boolean;
  paused?: boolean;
  variable?: number;
  history?: History;
  revisions?: Revision[];
  closed?: boolean;
  id: string;
  company: string;
  title: string;
  mark: number;
  city: string;
  mode: string;
  experience: string;
  path: number;
  skills: string[];
  weights: number[];
  description: string;
  low: number;
  high: number;
  bonus: number;
  benefits: string;
  bond: string;
  posted: string;
  sample: boolean;
  intern: boolean;
  lead?: string;
  position?: string;
};
export type SkillResult = { path: number; score: number; taken: string };
export type Profile = {
  name: string;
  project: string;
  skills: string;
  years: number;
  pay: number;
  preferences?: Preferences;
};
export type Preferences = {
  path: number;
  mode: "Any" | "On-site" | "Remote" | "Hybrid";
  kind: "Both" | "Full-time" | "Internship";
};
export function preferencesFor(p: Profile): Preferences {
  if (p.preferences) return p.preferences;
  const skills = p.skills
    .toLowerCase()
    .split(",")
    .map((v) => v.trim());
  const overlap = skillSets.map(
    (set) => set.filter((s) => skills.includes(s.toLowerCase())).length,
  );
  return {
    path: overlap.indexOf(Math.max(...overlap)),
    mode: "Any",
    kind: "Both",
  };
}
// Preferences change display order only. They are never hiring evidence.
export function sortRoles(
  jobs: Job[],
  prefs: Preferences,
  applied: string[] = [],
) {
  function priority(j: Job) {
    return (
      (j.sample ? 0 : 16) +
      (applied.includes(j.id) ? 0 : 8) +
      (j.path === prefs.path ? 4 : 0) +
      (prefs.kind === (j.intern ? "Internship" : "Full-time") ? 2 : 0) +
      (prefs.mode === j.mode ? 1 : 0)
    );
  }
  return [...jobs].sort((a, b) => priority(b) - priority(a));
}
export type Me = {
  id: string;
  email: string;
  company: string;
  role: "candidate" | "employer";
  profile: Profile;
  trial: string;
  demo: boolean;
};
export type Comparison = { count: number; rank: number; average?: number };
