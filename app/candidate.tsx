import { OrbitArt } from "./orbit";
import { Rounds } from "./rounds";
import { Partners, Evidence, Exam } from "./platform";
import { active } from "../shared/platform";
import { currentStatus, nextDue } from "../shared/catalog";
import { useRef, useState } from "react";
import { RecordCard, Changes, Audit } from "./accountability";
import {
  Bookmark,
  Search,
  LayoutGrid,
  GalleryHorizontalEnd,
  BriefcaseBusiness,
  Sparkles,
  Files,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  Clock3,
  ShieldCheck,
  CodeXml,
  ChartColumn,
  Workflow,
  Megaphone,
  Handshake,
  EyeOff,
  MapPin,
  SlidersHorizontal,
  Check,
  ArrowUpRight,
  BookOpen,
  ChartNoAxesColumn,
  MessagesSquare,
  Compass,
} from "lucide-react";
import {
  Job,
  Entry,
  range,
  money,
  day,
  paths,
  standing,
  tests,
  validUntil,
  best,
  skillSets,
  sortRoles,
  preferencesFor,
} from "../shared/catalog";
import {
  Photo,
  Mark,
  Heading,
  Sheet,
  Blank,
  useApp,
  date,
  age,
  leads,
  Note,
} from "./ui";
function Criteria({ j }: { j: Job }) {
  const { data } = useApp();
  const p = data.me?.profile;
  const match =
    p?.skills
      ?.toLowerCase()
      .split(",")
      .map((t) => t.trim()) || [];
  return (
    <div className="stack criteria">
      <h3>How you’re evaluated</h3>
      {j.skills.map((s, i) => (
        <div className="between" key={s}>
          <span>
            {s}
            {match.includes(s.toLowerCase()) && (
              <small>
                <Check /> On your profile
              </small>
            )}
          </span>
          <b>{j.weights[i]}%</b>
        </div>
      ))}
      <small>
        Passport check for {j.skills[0]}. Recruiter review for the other skills.
        Missing evidence stays unscored.
      </small>
    </div>
  );
}
function Progress() {
  const { data, go } = useApp();
  const [show, toggle] = useState(false);
  const me = data.me!;
  const prefs = preferencesFor(me.profile);
  const stat =
    data.credentials?.find(
      (c) => active(c) && c.path === prefs.path && c.market && c.count != null,
    ) ?? data.stats.find((s) => s.path === prefs.path);
  const pending = data.entries
    .filter((e) => nextDue(e))
    .sort((a, b) => nextDue(a)!.localeCompare(nextDue(b)!));
  const feedback = data.entries.filter((e) => e.note);
  return (
    <>
      <button
        aria-label="View my progress"
        className="white progressToggle"
        onClick={() => toggle(true)}
      >
        <ChartNoAxesColumn />
        <span>My progress</span>
      </button>
      {show && (
        <Sheet close={() => toggle(false)}>
          <h2>Your progress</h2>
          <small>
            <EyeOff /> Private to you · {paths[prefs.path]}
          </small>
          <button
            className="jumpCard"
            onClick={() => go("leaderboard", "career")}
          >
            <ChartNoAxesColumn />
            <span>
              <b>Career leaderboard</b>
              <small>
                {stat
                  ? standing(stat.rank ?? 0, stat.count ?? 0)
                  : "Take a skill check to get started"}
              </small>
            </span>
            <ChevronRight />
          </button>
          <button className="jumpCard" onClick={() => go("tracker")}>
            <Clock3 />
            <span>
              <b>{pending.length} awaiting a response</b>
              <small>
                {pending.length
                  ? "Earliest deadline · " + date(nextDue(pending[0])!)
                  : "View your application history"}
              </small>
            </span>
            <ChevronRight />
          </button>
          <button className="jumpCard" onClick={() => go("tracker")}>
            <MessagesSquare />
            <span>
              <b>Feedback and chats</b>
              <small>
                {feedback.length
                  ? feedback.length +
                    " decisions · " +
                    feedback.filter((e) => e.status === "Shortlisted").length +
                    " shortlisted"
                  : "Feedback appears here after screening"}
              </small>
            </span>
            <ChevronRight />
          </button>
          <button className="jumpCard" onClick={() => go("saved")}>
            <Bookmark />
            <span>
              <b>Saved roles</b>
              <small>{data.saved.length} bookmarked</small>
            </span>
            <ChevronRight />
          </button>
          <button
            className="link"
            onClick={() => go(me.demo ? "profile" : "edit")}
          >
            {me.demo ? "View profile" : "Edit job preferences"}
          </button>
        </Sheet>
      )}
    </>
  );
}
function JobTile({ j }: { j: Job }) {
  const { data, run, open, busy } = useApp();
  const saved = data.saved.includes(j.id);
  const applied = data.entries.some((e) => e.job === j.id);
  return (
    <article className="opportunity">
      <div className="between">
        <div className="row">
          <Mark j={j} />
          <div>
            <b>{j.company}</b>
            <small>
              {j.sample ? "Sample · " : ""}
              {age(j)}
            </small>
          </div>
        </div>
        <button
          disabled={busy}
          className="pin"
          aria-pressed={saved}
          aria-label={
            (saved ? "Unsave " : "Save ") + j.title + " at " + j.company
          }
          onClick={() => run("save", { id: j.id, saved: !saved })}
        >
          <Bookmark fill={saved ? "currentColor" : "none"} />
        </button>
      </div>
      <h3>
        <button onClick={() => open(j)}>{j.title}</button>
      </h3>
      <div className="jobMeta">
        <span>
          <MapPin />
          {j.city} · {j.mode}
        </span>
        <span>
          <BriefcaseBusiness />
          {j.experience}
        </span>
      </div>
      <b className="jobPay">{range(j)}</b>
      <div className="tags">
        {j.skills.map((k) => (
          <span key={k}>{k}</span>
        ))}
      </div>
      <footer>
        {j.sample && <Photo index={j.mark} />}
        <span>
          {j.sample ? leads[j.mark % 4] : j.lead || j.company} is hiring
        </span>
        <button className="viewJob" onClick={() => open(j)}>
          {applied ? "Applied" : "View role"}
          <ArrowUpRight />
        </button>
      </footer>
    </article>
  );
}
function Activity() {
  const { go, data } = useApp();
  const responses = data.entries
    .filter((e) => nextDue(e))
    .sort((a, b) => nextDue(a)!.localeCompare(nextDue(b)!));
  const first = responses[0];
  const prefs = preferencesFor(data.me!.profile);
  const stat =
    data.credentials?.find(
      (c) => c.path === prefs.path && active(c) && c.rank,
    ) ||
    (data.me?.demo ? data.stats.find((s) => s.path === prefs.path) : undefined);
  return (
    <aside className="activity">
      <section>
        <div className="between">
          <h3>My activity</h3>
          <Progress />
        </div>
        {(
          [
            ["tracker", "Applications", data.entries.length, Files],
            ["saved", "Saved roles", data.saved.length, Bookmark],
            ["tracker", "Awaiting feedback", responses.length, Clock3],
          ] as const
        ).map(([link, label, num, I]) => (
          <button className="activityLink" key={label} onClick={() => go(link)}>
            <I />
            {label}
            <b>{num}</b>
            <ChevronRight />
          </button>
        ))}
        {first && (
          <button className="dueNext" onClick={() => go("tracker")}>
            <span>Next response due</span>
            <b>
              {data.jobs.find((j) => j.id === first.job)?.company} ·{" "}
              {date(nextDue(first)!)}
            </b>
          </button>
        )}
      </section>
      <section className="coachPromo">
        <Sparkles />
        <h3>Career coach</h3>
        <p>Practice an interview or get feedback on your résumé.</p>
        <button onClick={() => go("coach")}>
          Ask your coach <ArrowRight />
        </button>
      </section>
      <button className="passportJump" onClick={() => go("passport")}>
        <BookOpen />
        <span>
          Skills Passport
          <small>
            {stat?.rank && stat.count
              ? standing(stat.rank, stat.count)
              : "Explore skill assessments"}
          </small>
        </span>
        <ChevronRight />
      </button>
    </aside>
  );
}
export function Discover({ saved }: { saved: boolean }) {
  const { data, run, go, open } = useApp();
  const [n, set] = useState(0),
    [q, search] = useState(""),
    [mode, filter] = useState(""),
    [filters, show] = useState(false);
  const x = useRef(0);
  const [deck, display] = useState(false);
  const p = data.me!.profile,
    prefs = preferencesFor(p);
  const [track, setTrack] = useState(""),
    [type, setType] = useState("");
  const activeFilters = !!(q || mode || track || type);
  function clear() {
    filter("");
    search("");
    setTrack("");
    setType("");
    set(0);
  }
  const list = sortRoles(
    data.jobs,
    prefs,
    data.entries.map((e) => e.job),
  ).filter(
    (j) =>
      !j.closed &&
      (!saved || data.saved.includes(j.id)) &&
      (!mode || j.mode === mode) &&
      (!track || String(j.path) === track) &&
      (!type || j.intern === (type === "Internship")) &&
      [j.company, j.title, j.city, ...j.skills]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const index = n % list.length,
    j = list[index];
  const applied = j && data.entries.some((e) => e.job === j.id);
  const [startY, setY] = useState(0);
  const isSaved = j && data.saved.includes(j.id);
  function move(d: number) {
    set((index + list.length + d) % list.length);
  }
  return (
    <section className="hub">
      {!saved && (
        <div className="greeting">
          <OrbitArt compact />
          <div>
            <h1>Hi, {p.name.trim().split(/\s+/)[0]}!</h1>
            <p>
              {paths[prefs.path]} ·{" "}
              {prefs.mode === "Any" ? "All work modes" : prefs.mode}
            </p>
            <button onClick={() => go(data.me!.demo ? "profile" : "edit")}>
              <SlidersHorizontal /> Job preferences
            </button>
          </div>
        </div>
      )}
      <div className={deck ? "hubLayout single" : "hubLayout"}>
        <div className="feed">
          <div className="between feedTitle">
            <h2>
              {saved ? "Saved roles" : "Jobs for you"}{" "}
              <span>{list.length}</span>
            </h2>
            <div className="row">
              <div className="displayToggle">
                <button
                  aria-label="Grid view"
                  title="Grid view"
                  aria-pressed={!deck}
                  onClick={() => display(false)}
                >
                  <LayoutGrid />
                </button>
                <button
                  aria-label="Swipe view"
                  title="Swipe view"
                  aria-pressed={deck}
                  onClick={() => display(true)}
                >
                  <GalleryHorizontalEnd />
                </button>
              </div>
              {deck ? (
                <Progress />
              ) : (
                <div className="quickProgress">
                  <Progress />
                </div>
              )}
            </div>
          </div>
          <div className="findJobs">
            <label>
              <Search />
              <input
                placeholder="Search jobs, skills or cities"
                type="search"
                aria-label="Search roles"
                value={q}
                onChange={(e) => {
                  search(e.target.value);
                  set(0);
                }}
              />
            </label>
            <button
              aria-label="Filters"
              aria-expanded={filters}
              className={
                "filterToggle " + (filters || activeFilters ? "black" : "white")
              }
              onClick={() => show(!filters)}
            >
              <SlidersHorizontal /> <span>Filters</span>
            </button>
          </div>
          {filters && (
            <div className="bar searchBar">
              <select
                aria-label="Work mode"
                value={mode}
                onChange={(e) => {
                  filter(e.target.value);
                  set(0);
                }}
              >
                <option value="">All modes</option>
                <option>Remote</option>
                <option>On-site</option>
                <option>Hybrid</option>
              </select>
              <select
                aria-label="Career path"
                value={track}
                onChange={(e) => {
                  setTrack(e.target.value);
                  set(0);
                }}
              >
                <option value="">All careers</option>
                {paths.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                aria-label="Role type"
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  set(0);
                }}
              >
                <option value="">All types</option>
                <option>Full-time</option>
                <option>Internship</option>
              </select>
              <button className="link" onClick={clear}>
                Reset
              </button>
            </div>
          )}
          {!saved && <Partners />}
          {!j ? (
            <Blank>
              <h3>
                {activeFilters
                  ? "No matching roles"
                  : saved
                    ? "No saved roles yet"
                    : "No open roles yet"}
              </h3>
              <button
                onClick={() => {
                  clear();
                  if (!activeFilters) go("work");
                }}
              >
                {activeFilters ? "Clear filters" : "Browse all roles"}{" "}
                <ArrowRight />
              </button>
            </Blank>
          ) : !deck ? (
            <div className="jobGrid">
              {list.map((role) => (
                <JobTile key={role.id} j={role} />
              ))}
            </div>
          ) : (
            <div className="spread">
              <div className="deck">
                <article
                  className="role"
                  key={j.id}
                  onTouchStart={(e) => {
                    x.current = e.touches[0].clientX;
                    setY(e.touches[0].clientY);
                  }}
                  onTouchEnd={(e) => {
                    let d = x.current - e.changedTouches[0].clientX;
                    if (
                      Math.abs(d) > 65 &&
                      Math.abs(d) >
                        Math.abs(startY - e.changedTouches[0].clientY)
                    )
                      move(Math.sign(d));
                  }}
                >
                  <div className="cover">
                    {j.sample ? <Photo index={j.mark} /> : <Mark j={j} />}
                    <span className="badge">
                      {j.sample ? "Sample · " : ""}
                      {age(j)}
                    </span>
                    <button
                      aria-label={isSaved ? "Unsave role" : "Save role"}
                      className="circle save"
                      onClick={() => run("save", { id: j.id, saved: !isSaved })}
                    >
                      <Bookmark fill={isSaved ? "currentColor" : "none"} />
                    </button>
                    <strong>
                      {j.sample
                        ? leads[j.mark % 4] + " is hiring"
                        : (j.lead || j.company) + " is hiring"}
                    </strong>
                  </div>
                  <div className="summary">
                    <Mark j={j} />
                    <small>
                      {j.company} {applied && " · Applied"}
                    </small>
                    <h2>{j.title}</h2>
                    <div className="metrics">
                      <div>
                        <b>{range(j)}</b>
                        <small>{j.intern ? "Stipend" : "Fixed pay"}</small>
                      </div>
                      <div>
                        <b>{j.experience}</b>
                        <small>Experience</small>
                      </div>
                      <div>
                        <b>{j.mode}</b>
                        <small>Work mode</small>
                      </div>
                    </div>
                    <div className="row location">
                      <MapPin />
                      {j.city} <span>·</span> <Clock3 />
                      Reply in 7 days
                    </div>
                  </div>
                </article>
                <div className="row controls">
                  <button
                    className="circle"
                    aria-label="Previous"
                    onClick={() => move(-1)}
                  >
                    <ChevronLeft />
                  </button>
                  <button className="black big" onClick={() => open(j)}>
                    {applied ? "View application" : "View role"}{" "}
                    <ArrowUpRight />
                  </button>
                  <button
                    className="circle"
                    aria-label="Next"
                    onClick={() => move(1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
                <small className="center">
                  {index + 1} of {list.length} roles
                </small>
                <button className="mobileFit" onClick={() => open(j)}>
                  <Compass />
                  <span>
                    <b>
                      {
                        j.skills.filter((s) =>
                          p.skills
                            .toLowerCase()
                            .split(",")
                            .map((v) => v.trim())
                            .includes(s.toLowerCase()),
                        ).length
                      }{" "}
                      of {j.skills.length} skills on your profile
                    </b>
                    <small>
                      {j.intern
                        ? "Monthly stipend"
                        : p.pay
                          ? p.pay <= j.high
                            ? "Meets your minimum"
                            : "Below your minimum"
                          : "Review salary and benefits"}{" "}
                      · See criteria
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              </div>
              <aside className="stack">
                <div className="stack">
                  <small className="eyebrow">Your fit at {j.company}</small>
                  {j.lead && (
                    <small>
                      {j.lead} · {j.position}
                    </small>
                  )}
                  <h2>{j.title}</h2>
                  <p>{j.description}</p>
                </div>
                <Criteria j={j} />
                <div className="row">
                  <span className="circle">
                    <EyeOff />
                  </span>
                  <div>
                    <b>
                      {j.intern
                        ? "Monthly stipend"
                        : !p.pay
                          ? "No salary preference"
                          : p.pay <= j.high
                            ? "Meets your minimum"
                            : "Below your minimum"}
                    </b>
                    <small>Salary preferences stay private</small>
                  </div>
                </div>
                <button className="white" onClick={() => go("passport")}>
                  <BookOpen /> Open Skills Passport <ChevronRight />
                </button>
              </aside>
            </div>
          )}
        </div>
        {!deck && <Activity />}
      </div>
    </section>
  );
}
