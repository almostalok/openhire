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
