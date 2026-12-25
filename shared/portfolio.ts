import { skillSets } from "./catalog";
export const knownSkills = Array.from(
  new Set([
    ...skillSets.flat(),
    "Python",
    "Java",
    "TypeScript",
    "Next.js",
    "Node.js",
    "HTML",
    "CSS",
    "C++",
    "C#",
    "PostgreSQL",
    "Git",
    "Excel",
    "Tableau",
    "Power BI",
    "Figma",
    "Google Analytics",
    "Google Ads",
    "Salesforce",
    "HubSpot",
    "Jira",
    "A/B testing",
    "Pandas",
    "REST",
    "Docker",
    "AWS",
    "MongoDB",
    "Kotlin",
    "Go",
    "Customer research",
    "React Native",
    "Linux",
    "Machine learning",
    "Product design",
    "B2B",
    "Lead generation",
  ]),
);
const escape = (s: string) => s.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g, "\\$&");
export function extractSkills(text: string) {
  return knownSkills.filter((s) =>
    new RegExp("(^|[^a-z0-9])" + escape(s) + "(?=$|[^a-z0-9])", "i").test(text),
  );
}
const identity =
  /@|https?:|www\.|(?:\d[ ()+.-]*){10}|(?:github|linkedin|bitbucket|behance|gitlab)\.|(?:^|\s)[a-z0-9-]+\.(?:com|in|io|org|dev|me|net|co)\b|\b(university|college|school|institute|email|contact|phone|linkedin|address|passport|aadhaar|date of birth|curriculum vitae|iit|nit|bits|cgpa|b\.?tech)\b/i;
export function privateLine(s: string, name = "") {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((n) => n.length > 2);
  return (
    identity.test(s) ||
    words.some((w) =>
      new RegExp("(^|\\W)" + escape(w) + "(\\W|$)", "i").test(s),
    )
  );
}
export function resumeDraft(raw: string, name = "") {
  const lines = raw
    .normalize("NFKC")
    .replace(/\r/g, "\n")
    .split(/\n|[•●▪]/)
    .map((l) =>
      l
        .replace(/\s+/g, " ")
        .replace(/^[-–* ]+/, "")
        .trim(),
    )
    .filter(Boolean);
  const first = lines[0] || "";
  const likelyName =
    /^[\p{Lu}][\p{L}.'-]+(?: [\p{Lu}][\p{L}.'-]+){1,3}$/u.test(first) &&
    !/(engineer|developer|analyst|skills|projects|resume|experience|education|summary|manager|designer|intern)/i.test(
      first,
    )
      ? first
      : "";
  const safe = lines.filter(
    (s) =>
      s !== likelyName && !privateLine(s, name) && !privateLine(s, likelyName),
  );
  const skills = extractSkills(
    safe
      .filter(
        (s) =>
          !/\b(no experience|not familiar|learning|want to learn|never used|without experience)\b/i.test(
            s,
          ),
      )
      .join("\n"),
  );
  const projects = safe
    .filter(
      (s) =>
        s.length >= 18 &&
        s.length <= 600 &&
        /\b(built|designed|implemented|created|developed|reduced|led|analy[sz]ed|launched|increased|managed|tested|improved|automated|wrote|generated|measured|mapped|collaborated|delivered|converted|maintained|shipped|conducted|deployed|grew|optimized|prepared|sold|presented|debugged)\b/i.test(
          s,
        ),
    )
    .slice(0, 10);
  return { skills, projects, excluded: lines.length - safe.length };
}
export const activities = [
  [
    "Build a searchable list and test it with empty and duplicate entries.",
    "Show how a React component handles loading and errors.",
    "Reproduce a broken interaction and write a regression test.",
  ],
  [
    "Write a grouped SQL query and check how nulls affect the total.",
    "Reconcile a pivot table with a raw dataset.",
    "Choose a chart and state the decision it supports.",
  ],
  [
    "Turn a stakeholder request into two testable acceptance criteria.",
    "Map an approval flow and identify its slowest handoff.",
    "Use a spreadsheet to quantify how much time a process change saves.",
  ],
  [
    "Write two campaign variants and name one success metric.",
    "Audit a landing page against a specific search intent.",
    "Compare acquisition costs by channel with a worked calculation.",
  ],
  [
    "Build a short prospect list and justify your selection criteria.",
    "Write an opening question and a follow-up for a hesitant buyer.",
    "Design a CRM follow-up sequence with dates and outcomes.",
  ],
];
export const scenarios = [
  "A list works locally but freezes with 10,000 rows. How would you investigate and test your fix?",
  "Two reports disagree on monthly revenue. Which SQL checks would you run first?",
  "Two stakeholders disagree on what ‘active customer’ means. How would you resolve this?",
  "Clicks doubled but signups stayed flat. What would you measure before changing the campaign?",
  "A prospect likes the product but says the timing is wrong. How would you respond and follow up?",
];
export function interview(path: number) {
  return [
    "Walk me through one project. What problem did you own and what did you do?",
    scenarios[path],
    "What evidence showed whether your approach worked? What would you change next time?",
  ];
}
export function practiceReview(answer: string) {
  const action =
    /\b(i|we)\s+(would|used|chose|created|wrote|tested|built|led|checked|asked|designed|measured|compared|found|implemented|will)|\bfirst\b/i.test(
      answer,
    );
  const evidence =
    /\d|measur|observ|metric|verif|test|result|feedback|compar/i.test(answer);
  const reason =
    /because|so that|instead|trade.off|therefore|since|to avoid/i.test(answer);
  return [
    action
      ? "You described an action."
      : "Describe the action you personally took.",
    evidence
      ? "Connect your evidence to the outcome."
      : "Add a test, observation or real measurement.",
    reason
      ? "Explain one alternative you considered."
      : "Explain why you chose this approach.",
  ].join(" ");
}
