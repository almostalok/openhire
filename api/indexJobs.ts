import type { Listing } from "../shared/platform";
import { transact } from "./db";
const boards = [
  ["lever", "meesho", "Meesho"],
  ["ashby", "sarvam", "Sarvam"],
  ["ashby", "notion", "Notion"],
  ["ashby", "atlan", "Atlan"],
  ["ashby", "elevenlabs", "ElevenLabs"],
  ["ashby", "deepgram", "Deepgram"],
] as const;
const fields: [RegExp, string][] = [
  [
    /analyst|analytics|data science|data scientist|business intelligence/i,
    "Data analytics",
  ],
  [/marketing|social media|seo/i, "Digital marketing"],
  [/sales|business development|account executive/i, "Sales"],
  [
    /software|developer|engineer|programmer|frontend|backend|devops|full.stack|machine learning/i,
    "Software development",
  ],
  [/accountant|finance|financial/i, "Finance"],
  [/design/i, "Design"],
  [/recruit|human resources|talent acquisition/i, "Human resources"],
  [/operations/i, "Operations"],
  [/product/i, "Product"],
  [/security|threat/i, "Cybersecurity"],
];
export function formListing(
  provider: string,
  slug: string,
  company: string,
  j: any,
  now = Date.now(),
): Listing | null {
  const lever = provider === "lever";
  const url = j?.applyUrl;
  const title = String(lever ? (j?.text ?? "") : (j?.title ?? "")).trim();
  const location = String(
    lever ? (j?.categories?.location ?? "") : (j?.location ?? ""),
  );
  if (
    !title ||
    !location ||
    typeof url !== "string" ||
    j.isListed === false ||
    j.isArchived ||
    !/\b(india|bengaluru|bangalore|pune|gurugram|gurgaon|mumbai|hyderabad|delhi|noida|chennai|kolkata)\b/i.test(
      location,
    )
  )
    return null;
  const prefix = lever ? "https://jobs.lever.co/" : "https://jobs.ashbyhq.com/";
  if (
    !url.toLowerCase().startsWith(prefix + slug + "/") ||
    !new RegExp(
      "^[a-f0-9-]{36}/" + (lever ? "apply" : "application") + "$",
      "i",
    ).test(url.slice(prefix.length + slug.length + 1))
  )
    return null;
  const body = String(j.descriptionPlain || j.descriptionPlainText || "").slice(
    0,
    30000,
  );
  const posted = new Date(j.createdAt || j.publishedAt).getTime();
  const mode =
    (
      { onsite: "On-site", hybrid: "Hybrid", remote: "Remote" } as Record<
        string,
        string
      >
    )[String(j.workplaceType).toLowerCase()] || "Undisclosed";
  const type = String(j.employmentType || j.categories?.commitment || "");
  const jobType = /\bintern(ship)?\b/i.test(type + " " + title)
    ? "Internship"
    : /full.?time/i.test(type)
      ? "Full-time"
      : /part.?time/i.test(type)
        ? "Part-time"
        : /contract/i.test(type)
          ? "Contract"
          : "Job";
  const experience =
    body.match(/\b\d{1,2}\s*(?:[-–—]|to)\s*\d{1,2}\s*years?\b/i)?.[0] ||
    body.match(
      /\b\d{1,2}\+?\s*years? (?:of )?(?:relevant |professional )?experience/i,
    )?.[0] ||
    (/\bfreshers?\b/i.test(body) ? "Fresher" : undefined);
  const skills = [
    "React",
    "TypeScript",
    "JavaScript",
    "Python",
    "Java",
    "SQL",
    "Excel",
    "Figma",
    "Power BI",
    "AWS",
    "Salesforce",
    "Kotlin",
    "SEO",
    "Tableau",
    "Node.js",
    "Docker",
    "Go",
    "Kubernetes",
    "PyTorch",
    "C++",
    "Rust",
  ].filter((s) =>
    new RegExp("\\b" + s.replace(/[.+]/g, "\\$&") + "(?=\\W|$)", "i").test(
      title + " " + body,
    ),
  );
  const city = location
    .split(",")[0]
    .trim()
    .replace(/^bangalore$/i, "Bengaluru");
  const salary = j.salaryRange;
  const pay =
    salary?.min && salary.max && salary.currency
      ? salary.currency +
        " " +
        salary.min +
        "–" +
        salary.max +
        " " +
        (salary.interval || "")
      : j.compensation?.compensationTierSummary;
  return {
    id: url,
    url,
    source: "forms:" + slug,
    company,
    title,
    mode,
    jobType,
    experience,
    skills,
    city,
    pay: typeof pay === "string" ? pay : undefined,
    field:
      fields.find(([re]) => re.test(title))?.[1] ||
      j.department ||
      j.categories?.department ||
      "Other",
    posted: Number.isFinite(posted)
      ? new Date(posted).toISOString()
      : undefined,
    checked: new Date(now).toISOString(),
    indexed: true,
    expires: new Date(now + 86400000).toISOString(),
  };
}
export async function refreshIndex() {
  await Promise.all(
    boards.map(async ([provider, slug, company]) => {
      try {
        const url =
          provider === "lever"
            ? "https://api.lever.co/v0/postings/" + slug + "?mode=json"
            : "https://api.ashbyhq.com/posting-api/job-board/" +
              slug +
              "?includeCompensation=true";
        const res = await fetch(url, {
          signal: AbortSignal.timeout(18000),
          redirect: "error",
        });
        if (!res.ok) throw Error();
        const data = await res.json();
        const jobs = provider === "lever" ? data : data.jobs;
        if (
          !Array.isArray(jobs) ||
          jobs.some((j) => typeof j?.applyUrl !== "string")
        )
          throw Error();
        const rows = jobs
          .map((j) => formListing(provider, slug, company, j))
          .filter((r): r is Listing => r !== null);
        await transact(async (q) => {
          await q("delete from listings where source=$1", ["forms:" + slug]);
          for (const r of rows)
            await q(
              "insert into listings values ($1,$2,$3) on conflict(id) do update set source=excluded.source,data=excluded.data",
              [r.id, r.source, JSON.stringify(r)],
            );
        });
        console.log(company, rows.length, "application forms");
      } catch {
        console.warn(company, "feed unavailable; retaining unexpired forms");
      }
    }),
  );
}
