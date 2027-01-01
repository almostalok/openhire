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
  questions?: string[];
  answers?: string[];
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
export function compareScores(
  value: number | null,
  scores: number[],
): Comparison {
  const count = scores.length;
  if (value == null || count < 10) return { count, rank: 0 };
  return {
    count,
    rank: 1 + scores.filter((v) => v > value).length,
    average: Math.round(scores.reduce((a, b) => a + b, 0) / count),
  };
}
export type Entry = {
  average?: number;
  withdrawn?: string;
  credential?: string;
  credentialState?: string;
  changes?: {
    at: string;
    reason: string;
    before: (number | null)[];
    after: (number | null)[];
  }[];
  decisionScores?: (number | null)[];
  explanations?: string[];
  offerReply?: string;
  profileVersion?: number;
  resultTaken?: string;
  sharedRank?: string;
  hasDocument?: boolean;
  skillRanks?: Comparison[];
  stages?: Stage[];
  revision?: number;
  update?: string;
  updated?: string;
  responded?: string;
  answered?: string;
  original?: { status: string; scores: (number | null)[]; weights: number[] };
  decisionWeights?: number[];
  id: string;
  job: string;
  alias: string;
  profile: Omit<Profile, "pay" | "preferences">;
  status: string;
  created: string;
  due: string;
  note: string;
  review: string;
  answer: string;
  reviewDue?: string;
  match: string;
  score: number | null;
  coverage: number;
  rank: number;
  count: number;
  scores: (number | null)[];
  email?: string;
  messages?: { role: Me["role"]; text: string; time: string }[];
};
export type Model = {
  workspace?: import("./platform").Workspace;
  credentials?: import("./platform").Credential[];
  listings?: import("./platform").Listing[];
  external?: import("./platform").ExternalRecord[];
  ops?: import("./platform").AdminData;
  notices?: { id: string; kind: string; created: string }[];
  billing?: boolean;
  mailReady?: boolean;
  sampleSharing?: boolean;
  documentName?: string;
  ai?: boolean;
  practice?: { path: number; completed: string }[];
  me: Me | null;
  jobs: Job[];
  saved: string[];
  entries: Entry[];
  results: SkillResult[];
  stats: (Comparison & { path: number })[];
};
export function money(amount: number, intern = false) {
  return intern
    ? "₹" + (amount * 1000).toLocaleString("en-IN")
    : "₹" + amount + "L";
}
export function range(job: Job) {
  return (
    money(job.low, job.intern) +
    (job.high !== job.low ? "–" + money(job.high, job.intern) : "") +
    (job.intern ? " / mo" : " / yr")
  );
}
export function standing(rank: number, count: number) {
  return count < 10
    ? "Waiting for " + (10 - count) + " more"
    : count < 50
      ? "Provisional · " + rank + " of " + count
      : count < 100
        ? "Rank " + rank + " of " + count
        : "Top " +
          Math.max(1, Math.ceil((rank * 100) / count)) +
          "% · " +
          count +
          " people";
}
export function grade(scores: (number | null)[], weights: number[]) {
  const coverage = weights.reduce(
    (n, w, i) => n + (scores[i] != null ? w : 0),
    0,
  );
  const score = coverage
    ? Math.round(
        weights.reduce((n, w, i) => n + (scores[i] ?? 0) * w, 0) / coverage,
      )
    : null;
  return { score, coverage };
}
export function validWeights(weights: number[]) {
  return (
    weights.length === 3 &&
    weights.every(
      (w, i) => Number.isInteger(w) && Math.abs(w - standard[i]) <= 10,
    ) &&
    weights.reduce((s, w) => s + w, 0) === 100
  );
}
export const empty: Model = {
  me: null,
  jobs: [],
  entries: [],
  results: [],
  saved: [],
  stats: [],
};
export const day = 86400000;
export function validUntil(taken: string) {
  const d = new Date(taken);
  const m = d.getUTCMonth();
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  if (d.getUTCMonth() !== m) d.setUTCDate(0);
  return d;
}
export function best(results: SkillResult[], path: number, now = Date.now()) {
  return results
    .filter((r) => r.path === path && +validUntil(r.taken) > now)
    .sort((a, b) => b.score - a.score)[0];
}
export const tests = [
  [
    [
      "Which value does [2, 3, 4].filter(n => n > 2).length return?",
      "1",
      "2",
      "3",
    ],
    ["Which array method creates a transformed copy?", "map", "push", "pop"],
    ["Which check matches only the number 0?", "!x", "x == 0", "x === 0"],
  ],
  [
    [
      "Which clause filters groups after aggregation?",
      "WHERE",
      "HAVING",
      "ORDER BY",
    ],
    [
      "Which expression counts rows including null values?",
      "COUNT(*)",
      "COUNT(price)",
      "SUM(price)",
    ],
    [
      "Which join retains unmatched rows from the left table?",
      "INNER JOIN",
      "CROSS JOIN",
      "LEFT JOIN",
    ],
  ],
  [
    [
      "Which requirement can be tested directly?",
      "Load quickly",
      "Show results within 2 seconds",
      "Feel modern",
    ],
    [
      "Two teams disagree on a policy. What should you identify first?",
      "Decision owner and business goal",
      "UI colours",
      "Deployment date",
    ],
    [
      "Which item captures an expected outcome?",
      "Status meeting",
      "Budget",
      "Acceptance criterion",
    ],
  ],
  [
    [
      "A campaign costs ₹600 and brings in 12 customers. Cost per customer?",
      "₹12",
      "₹50",
      "₹72",
    ],
    [
      "40 signups from 800 visits gives what conversion rate?",
      "5%",
      "2%",
      "20%",
    ],
    [
      "Which test isolates the effect of a new headline?",
      "Change the whole design",
      "Compare unrelated campaigns",
      "Randomize the headline only",
    ],
  ],
  [
    [
      "A customer asks for a follow-up next Monday. What should be recorded?",
      "Closed won",
      "A dated follow-up task",
      "Disqualified",
    ],
    [
      "Which question opens a discovery call?",
      "What problem are you solving?",
      "Can you pay today?",
      "Are we done?",
    ],
    [
      "Which is a clear next step?",
      "Stay in touch",
      "Review later",
      "Agree on a demo time",
    ],
  ],
];
