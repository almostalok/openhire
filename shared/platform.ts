import { day, validUntil } from "./catalog";
const conversion =
  "There are 45 signups in 900 visits. What percentage converted?";
export const assessmentVersion = (path: number) =>
  path === 1 ? "entry-v2" : "entry-v1";
export const challenges = [
  [
    "What does [1,2,2,3].filter(x=>x%2===0).length return?",
    "How many distinct keys remain after inserting A, B, A into a Map?",
    "Write a JavaScript function to remove duplicate IDs while retaining first occurrence order. Explain your handling of empty input and test cases.",
  ],
  [
    "A table has 15 rows with 4 null prices. What is COUNT(price)?",
    conversion,
    "Write SQL to find repeat customers with two or more paid orders. Explain how to avoid counting the same order twice and how you would test the result.",
  ],
  [
    "A queue falls from 200 cases to 150. What is the percentage reduction?",
    "The same review now takes 8 rather than 12 minutes. How many hours are saved on 90 reviews?",
    "Define a measurable checkout requirement, two acceptance tests and one exception. Explain how you would resolve a conflicting stakeholder request.",
  ],
  [
    "A campaign costs ₹2400 for 12 new customers. What is the acquisition cost in rupees?",
    conversion,
    "Plan a controlled experiment to reduce acquisition costs. Include the audience, one variable, a success metric and a stopping rule.",
  ],
  [
    "Of 80 qualified leads, 12 book meetings. What is the booking rate in percent?",
    "Eight meetings require 40 calls. At that rate how many calls yield 15 meetings?",
    "Write a short outreach message for a retail inventory tool. Include a discovery question, a specific next step and a CRM follow-up plan.",
  ],
];
export type Credential = {
  reused?: { from: number; taken: string };
  id: string;
  path: number;
  taken: string;
  status: "Pending" | "Reviewed" | "Disputed" | "Verified";
  response: string;
  objective: number;
  answers: number[];
  score?: number;
  rubric?: number[];
  note?: string;
  due: string;
  dispute?: string;
  prior?: number;
  market: boolean;
  average?: number;
  dimensions?: import("./catalog").Comparison[];
  rank?: number;
  count?: number;
  version: string;
};
export function active(c: Credential) {
  return (
    c.status === "Verified" &&
    c.score != null &&
    +validUntil(c.reused?.taken ?? c.taken) > Date.now()
  );
}
export function reusable(c: Credential, path: number) {
  return (
    (path === 1 || path === 3) &&
    (c.path === 1 || c.path === 3) &&
    path !== c.path &&
    !c.reused &&
    active(c) &&
    c.version === assessmentVersion(c.path) &&
    challenges[path][1] === challenges[c.path][1]
  );
}
export const externalStages = [
  "Opened",
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Declined",
  "Withdrawn",
] as const;
export type ExternalRecord = {
  listing: Listing;
  status: (typeof externalStages)[number];
  updated: string;
  followUp: string;
};
export type Listing = {
  indexed?: boolean;
  deadline?: string;
  posted?: string;
  field?: string;
  jobType?: string;
  experience?: string;
  skills?: string[];
  id: string;
  source: string;
  title: string;
  company: string;
  city: string;
  mode: string;
  url: string;
  pay?: string;
  eligibility?: string;
  checked: string;
  expires: string;
};
export type Workspace = {
  verified?: boolean;
  reason?: string;
  proof?: string;
  plan?: string;
  limit?: number;
  requested?: string;
  draft?: string;
  emailAlerts?: boolean;
  emailVerified?: boolean;
  version?: number;
  customer?: string;
  until?: string;
  reference?: string;
  stipend?: number;
  inbox?: boolean;
};
export type AdminData = {
  permissions: string[];
  assessments: Credential[];
  teams: { id: string; company: string; state: Workspace }[];
  listingCount: number;
  failures: { id: string; kind: string }[];
};
export const tiers = { Starter: 3, Growth: 10, Scale: 30 };
export function draftDeadline() {
  return new Date(Date.now() + 5 * day).toISOString();
}
