import { refreshReviewed } from "./reviewed";
import type { Listing } from "../shared/platform";
import type { Query } from "./db";
import { setTimeout as pause } from "node:timers/promises";

type Source = "Astra" | "Unstop";
const indexes = {
  Astra: "https://useastra.in/sitemap.xml",
  Unstop: "https://unstop.com/sitemaps/opportunity/sitemap1.xml",
};
const hour = 3600000;
function clean(s: unknown) {
  return typeof s === "string"
    ? s
        .replace(/&amp;/g, "&")
        .replace(/&nbsp;/g, " ")
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/\s+/g, " ")
        .trim()
    : "";
}
const fields: [RegExp, string][] = [
  [
    /data analyst|analytics|data science|data scientist|business intelligence/i,
    "Data analytics",
  ],
  [/business analyst/i, "Business analysis"],
  [/marketing|social media|seo/i, "Digital marketing"],
  [/sales|business development/i, "Sales"],
  [
    /software|developer|programmer|frontend|backend|devops|full.stack|machine learning|web engineer|engineer.*(data|ai)/i,
    "Software development",
  ],
  [/accountant|finance|financial/i, "Finance"],
  [/design/i, "Design"],
  [/recruit|human resources|talent acquisition/i, "Human resources"],
  [/operations/i, "Operations"],
  [/security|threat/i, "Cybersecurity"],
];
export function vacancy(
  source: Source,
  url: string,
  html: string,
  now = Date.now(),
): Listing | null {
  const body = clean(
    html
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]*>/g, " "),
  );
  if (
    /application(s)? (are |is )?closed|registration(s)? (are )?closed|\(closed\)|deadline (expired|passed)/i.test(
      body.slice(0, 650),
    )
  )
    return null;
  if (!/\bapply\b/i.test(body.slice(0, 650))) return null;
  for (const block of html.matchAll(
    /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    let root;
    try {
      root = JSON.parse(block[1]);
    } catch {
      continue;
    }
    const job = [root, ...(root?.["@graph"] ?? [])].find(
      (x) => x?.["@type"] === "JobPosting",
    );
    if (!job) continue;
    const title = clean(job.title),
      company = clean(job.hiringOrganization?.name);
    const posted = Date.parse(job.datePosted);
    const deadline = Date.parse(job.validThrough);
    if (
      !title ||
      !company ||
      !Number.isFinite(posted) ||
      posted > now ||
      (job.validThrough && !Number.isFinite(deadline)) ||
      deadline <= now
    )
      return null;
    if (source === "Unstop" && !Number.isFinite(deadline)) return null;
    const astra = source === "Astra";
    const where = body.match(/\bWhere (.{1,64}?) \((Remote|Hybrid|On-site)\)/i);
    const place = clean(job.jobLocation?.address?.addressLocality);
    const suffix = body.split(" Login Free Apply")[0]?.split(" - ");
    const location =
      !astra &&
      suffix.length >= 3 &&
      suffix.at(-2)?.trim().toLowerCase() === company.toLowerCase()
        ? suffix.at(-1)
        : "";
    const mode =
      where?.[2] ||
      (/TELECOMMUTE/i.test(job.jobLocationType) ||
      /\b(remote|work from home)\b/i.test(body)
        ? "Remote"
        : /\bhybrid\b/i.test(body)
          ? "Hybrid"
          : /\b(on.site|work from office|in.office)\b/i.test(body)
            ? "On-site"
            : "Undisclosed");
    const experience =
      body.match(/\b\d{1,2}\s*(?:[-–—]|to)\s*\d{1,2}\s*years?\b/i)?.[0] ||
      body.match(/\b\d{1,2}\+\s*years?\b/i)?.[0] ||
      (/\bfreshers?\b/i.test(body.slice(0, 500))
        ? "Fresher"
        : body.match(/Who can apply (.{1,45}?) Pay /)?.[1]);
    const jobType =
      /internship/i.test(url) || /intern/i.test(job.employmentType)
        ? "Internship"
        : /part.time/i.test(job.employmentType + " " + title)
          ? "Part-time"
          : /contract/i.test(job.employmentType + " " + title)
            ? "Contract"
            : /full.time/i.test(job.employmentType + " " + body)
              ? "Full-time"
              : "Job";
    const pay = body.match(/Pay (₹.{1,48}?) Where /)?.[1];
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
    ].filter((s) =>
      new RegExp("\\b" + s.replace(".", "\\.") + "\\b", "i").test(body),
    );
    return {
      id: url,
      url,
      source,
      title,
      company,
      mode,
      city: clean(where?.[1] || location || place) || "Undisclosed",
      jobType,
      experience,
      skills,
      pay,
      field: fields.find(([pattern]) => pattern.test(title))?.[1] || "Other",
      checked: new Date(now).toISOString(),
      expires: new Date(
        Math.min(deadline || Infinity, now + 24 * hour),
      ).toISOString(),
      deadline: deadline ? new Date(deadline).toISOString() : undefined,
      posted: new Date(posted).toISOString(),
      indexed: true,
    };
  }
  return null;
}
async function read(url: string) {
  const res = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(12000),
    headers: {
      "User-Agent":
        "OpenHireJobIndex/1.0 (+https://github.com/almostalok/openhire)",
    },
  });
  if (res.status === 404 || res.status === 410) return "";
  if (!res.ok) throw Error(String(res.status));
  return res.text();
}
export async function syncIndex(q: Query, source: Source, limit = 24) {
  const xml = await read(indexes[source]);
  const host = new URL(indexes[source]).host;
  const urls = [
    ...new Set(
      [
        ...xml.matchAll(
          /<loc>(https:\/\/[^/]+\/(?:jobs|internships)\/[\w-]+-\d{4,})<\/loc>/g,
        ),
      ]
        .map((m) => m[1])
        .filter((s) => new URL(s).host === host),
    ),
  ].sort((a, b) => Number(b.split("-").at(-1)) - Number(a.split("-").at(-1)));
  if (!urls.length) throw Error("No sitemap entries");
  if (source === "Unstop") return refreshReviewed(q, new Set(urls));
  const jobs = urls.filter((u) => u.includes("/jobs/")),
    interns = urls.filter((u) => u.includes("/internships/"));
  const selected = [
    ...new Set([
      ...jobs.slice(0, limit / 2),
      ...interns.slice(0, limit / 2),
      ...urls.slice(0, limit),
    ]),
  ].slice(0, limit);
  let count = 0,
    errors = 0;
  for (const url of selected) {
    await pause(1100);
    try {
      const html = await read(url);
      const row = vacancy(source, url, html);
      if (row) {
        await q(
          "insert into listings values ($1,$2,$3) on conflict(id) do update set data=excluded.data where listings.data->>'indexed'='true'",
          [url, source, JSON.stringify(row)],
        );
        count++;
      } else if (
        !html ||
        /\(Closed\)|applications? (are )?closed|registrations? (are )?closed/i.test(
          html,
        )
      ) {
        await q(
          "delete from listings where id=$1 and data->>'indexed'='true'",
          [url],
        );
      }
    } catch (e) {
      errors++;
      if (errors >= 3 || /429|403/.test(String(e))) break;
    }
  }
  console.log(source, "open roles indexed", count, "fetch errors", errors);
}
export async function refreshIndex(q: Query) {
  await q(
    "delete from listings where data->>'indexed'='true' and data->>'expires'<=$1",
    [new Date().toISOString()],
  );
  await Promise.allSettled(
    (Object.keys(indexes) as Source[]).map((s) =>
      syncIndex(q, s).catch(() => console.warn(s, "index unavailable")),
    ),
  );
}
