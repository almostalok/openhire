import { describe, type Filters } from "../shared/jobFilters";
import { paths, type Job } from "../shared/catalog";
import type { Listing } from "../shared/platform";

export function JobFilters({
  roles,
  value,
  onChange,
  reset,
}: {
  roles: (Job | Listing)[];
  value: Filters;
  onChange: (f: Filters) => void;
  reset: () => void;
}) {
  const records = roles.map(describe);
  const field = (
    key: Exclude<keyof Filters, "pay" | "years" | "ranked">,
    label: string,
    defaults: string[] = [],
  ) => {
    const values = new Set([
      ...defaults,
      ...records.map((r) => String(r[key] || "")).filter(Boolean),
    ]);
    return (
      <label key={key}>
        {label}
        <select
          aria-label={label}
          value={value[key]}
          onChange={(e) => onChange({ ...value, [key]: e.target.value })}
        >
          <option value="">All</option>
          {Array.from(values).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
    );
  };
  return (
    <div className="jobFilters">
      {field("jobType", "Job type", [
        "Full-time",
        "Internship",
        "Part-time",
        "Contract",
      ])}
      <label>
        My experience
        <select
          aria-label="My experience"
          value={value.years}
          onChange={(e) => onChange({ ...value, years: e.target.value })}
        >
          <option value="">Any</option>
          {Array.from({ length: 16 }, (_, n) => (
            <option key={n} value={n}>
              {n === 0 ? "Fresher" : n + " year" + (n === 1 ? "" : "s")}
            </option>
          ))}
        </select>
      </label>
      {field("field", "Field", paths)}
      {field("mode", "Work mode", ["Remote", "Hybrid", "On-site"])}
      {field("city", "Location")}
      <label>
        Compensation
        <select
          value={value.pay}
          onChange={(e) => onChange({ ...value, pay: e.target.value })}
        >
          <option value="">Any</option>
          <option value="yes">Pay disclosed</option>
        </select>
      </label>
      <label>
        Leaderboard
        <select
          value={value.ranked}
          onChange={(e) => onChange({ ...value, ranked: e.target.value })}
        >
          <option value="">All jobs</option>
          <option value="yes">Ranked jobs only</option>
        </select>
      </label>
      <button className="white" onClick={reset}>
        Reset filters
      </button>
    </div>
  );
}
