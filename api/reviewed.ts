import type { Listing } from "../shared/platform";
import type { Query } from "./db";

// Published deadlines converted from IST. Rechecks never extend a deadline.
const reviewed = [
  [
    "jobs/travel-sales-executive-weekend-nomads-1910188",
    "Travel Sales Executive",
    "Weekend Nomads",
    "Noida",
    "Sales",
    "Job",
    "2027-01-14T18:30:00Z",
    "Fresher / Experienced",
  ],
  [
    "internships/software-engineer-internship-paypal-india-private-limited-1882622",
    "Software Engineer Intern",
    "PayPal India",
    "Bangalore",
    "Software development",
    "Internship",
    "2027-01-05T17:53:00Z",
    "",
  ],
  [
    "internships/marketing-internship-scrub-scrub-1895566",
    "Marketing Intern",
    "Scrub",
    "Remote",
    "Digital marketing",
    "Internship",
    "2027-01-09T18:30:00Z",
    "Fresher",
  ],
  [
    "internships/full-stack-developer-internship-algoforce-ai-1889455",
    "Full Stack Developer Intern",
    "AlgoForce AI",
    "Undisclosed",
    "Software development",
    "Internship",
    "2027-01-07T18:30:00Z",
    "Fresher",
  ],
  [
    "jobs/frontend-developer-shaivika-groups-1874080",
    "Frontend Developer",
    "Shaivika Groups",
    "Kadapa",
    "Software development",
    "Job",
    "2027-01-01T18:30:00Z",
    "Fresher",
  ],
];
export async function refreshReviewed(q: Query, urls: Set<string>) {
  const checked = "2027-01-01T14:10:00.000Z";
  for (const [
    path,
    title,
    company,
    city,
    field,
    jobType,
    end,
    experience,
  ] of reviewed) {
    const url = "https://unstop.com/" + path;
    if (
      !urls.has(url) ||
      Date.parse(end) <= Date.now() ||
      Date.now() < Date.parse(checked)
    ) {
      await q(
        "delete from listings where id=$1 and source='Unstop' and data->>'indexed'='true'",
        [url],
      );
      continue;
    }
    const listing: Listing = {
      source: "Unstop",
      title,
      company,
      city,
      field,
      jobType,
      experience,
      checked,
      url,
      id: url,
      expires: new Date(Date.parse(end)).toISOString(),
      mode:
        city === "Remote"
          ? "Remote"
          : city === "Kadapa"
            ? "Hybrid"
            : "Undisclosed",
      indexed: true,
    };
    await q(
      "insert into listings values ($1,$2,$3) on conflict(id) do nothing",
      [url, "Unstop", JSON.stringify(listing)],
    );
  }
}
