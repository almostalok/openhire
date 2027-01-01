import { paths, type Job } from "./catalog";
import type { Listing } from "./platform";
export const allFilters = {
  mode: "",
  field: "",
  jobType: "",
  years: "",
  city: "",
  pay: "",
  ranked: "",
};
export type Filters = typeof allFilters;
export function describe(j: Job | Listing) {
  if ("source" in j)
    return {
      ...j,
      field: j.field || "",
      jobType: j.jobType || "",
      experience: j.experience || "",
      skills: j.skills || [],
    };
  return {
    ...j,
    field: paths[j.path],
    jobType: j.intern ? "Internship" : "Full-time",
    source: j.sample ? "Sample" : "Open Hire direct",
    pay: true,
    eligibility: "",
  };
}
export function acceptsYears(value: string, years: number) {
  const s = value.toLowerCase().trim();
  if (s === "fresher / experienced") return true;
  if (/month/.test(s)) return false;
  const range = s.match(/(\d+(?:\.\d+)?)\s*(?:[-–—]|to)\s*(\d+(?:\.\d+)?)/);
  if (range) return years >= Number(range[1]) && years <= Number(range[2]);
  if (/fresher|no experience|entry.level/.test(s)) return years === 0;
  const n = s.match(/\d+(?:\.\d+)?/);
  if (!n || /month/.test(s)) return false;
  if (/up to|max/.test(s)) return years <= Number(n[0]);
  return /\+|minimum|at least/.test(s)
    ? years >= Number(n[0])
    : years === Number(n[0]);
}
export function matches(j: Job | Listing, filters: Filters, query: string) {
  const r = describe(j);
  return (
    (!filters.ranked || !("source" in j)) &&
    (["mode", "field", "jobType", "city"] as const).every(
      (k) => !filters[k] || filters[k].toLowerCase() === r[k]?.toLowerCase(),
    ) &&
    (!filters.years || acceptsYears(r.experience, Number(filters.years))) &&
    (!filters.pay || Boolean(r.pay)) &&
    [
      r.title,
      r.company,
      r.city,
      r.mode,
      r.field,
      r.jobType,
      r.experience,
      r.eligibility,
      ...r.skills,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  );
}
