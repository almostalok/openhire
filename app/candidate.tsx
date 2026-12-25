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
export function Details({ j }: { j: Job }) {
  const { data, open, run, go, busy } = useApp();
  const me = data.me,
    applied = data.entries.find((e) => e.job === j.id),
    sample = j.sample && me && !me.demo;
  const result = data.sampleSharing ? best(data.results, j.path) : undefined;
  const [confirm, set] = useState(false);
  const [share, consent] = useState(false);
  const [credential, pick] = useState(""),
    [document, attach] = useState(false);
  const options =
    data.credentials?.filter((c) => c.path === j.path && active(c)) ?? [];
  const minimum = j.intern ? data.workspace?.stipend : me?.profile.pay;
  return (
    <Sheet close={() => open(null)}>
      <div className="roleHead">
        <Heading j={j} />
        <div className="roleFacts">
          <span>{range(j)}</span>
          <span>{j.experience}</span>
          <span>{j.intern ? "Internship" : "Full-time"}</span>
        </div>
      </div>
      {confirm ? (
        <>
          <h2>Review application</h2>
          <div className="inset stack">
            <h3>Anonymous profile</h3>
            {me!.profile.skills} · {me!.profile.years} yrs
            <p>{me!.profile.project}</p>
            <small>
              {credential
                ? "Verified result shared"
                : result && share
                  ? j.skills[0] + " check · " + result.score + "/100"
                  : "No Passport score shared"}{" "}
              ·{" "}
              {!minimum
                ? "No budget preference"
                : minimum <= j.high
                  ? "Within budget"
                  : "Above budget"}
            </small>
          </div>
          {!!options.length && (
            <label>
              Verified evidence
              <select
                value={credential}
                onChange={(ev) => {
                  pick(ev.target.value);
                  consent(false);
                }}
              >
                <option value="">Do not share</option>
                {options.map((c) => (
                  <option key={c.id} value={c.id}>
                    {j.skills[0]} · {c.score}/100 · {date(c.taken)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {data.documentName && (
            <label className="agree">
              <input
                type="checkbox"
                checked={document}
                onChange={(ev) => attach(ev.target.checked)}
              />
              Release my original PDF only after shortlisting
            </label>
          )}
          {result && !credential && (
            <label className="agree">
              <input
                type="checkbox"
                checked={share}
                onChange={(ev) => consent(ev.target.checked)}
              />
              Share my sample {j.skills[0]} result ({result.score}/100) for this
              application
            </label>
          )}
          <p>
            Only this preview goes to {j.company}. Your name and email unlock if
            shortlisted. Feedback is due by {date(Date.now() + 7 * day)}.
          </p>
          <button
            className="black big"
            disabled={busy}
            onClick={async () => {
              if (
                await run("apply", {
                  id: j.id,
                  share,
                  credential,
                  document,
                  resultTaken: result?.taken,
                  profileVersion: data.workspace?.version ?? 0,
                  revision: j.revisions?.length ?? 0,
                })
              )
                go("tracker");
            }}
          >
            Submit application <ArrowRight />
          </button>
          <button onClick={() => set(false)}>Back to role</button>
        </>
      ) : (
        <>
          <div className="roleBody">
            <section className="stack">
              {j.lead && (
                <div className="row">
                  <b>{j.lead}</b>
                  <small>
                    {j.position} · {j.company}
                  </small>
                </div>
              )}
              {j.sample && (
                <div className="row lead compact">
                  <Photo index={j.mark} />
                  {leads[j.mark % 4]} is hiring at {j.company}
                </div>
              )}
              <p>{j.description}</p>
              <small>
                {j.verified
                  ? "Verified organization"
                  : j.sample
                    ? "Sample organization"
                    : "Organization verification pending"}
              </small>
              <div className="inset stack">
                <h3>
                  {range(j)} {j.intern ? "stipend" : "fixed"}
                </h3>
                <div className="between">
                  <span>Target bonus</span>
                  <b>{j.bonus ? money(j.bonus, j.intern) : "None"}</b>
                </div>
                <div>
                  Variable pay ·{" "}
                  {j.variable ? money(j.variable, j.intern) : "None"}
                </div>
                <div>Benefits · {j.benefits}</div>
                <div>Service bond · {j.bond}</div>
                <div>Experience · {j.experience}</div>
              </div>
            </section>
            <section className="stack">
              <Criteria j={j} />
              <Changes j={j} />
              <RecordCard j={j} />
            </section>
          </div>
          <small>
            <Clock3 /> Screening feedback within 7 calendar days
          </small>
          {j.sample && (
            <small className="notice">
              Fictional role. Applications stay in the shared demo.{" "}
              {sample ? "Opening the demo signs you out." : ""}
            </small>
          )}
          {applied ? (
            <button className="black" onClick={() => go("tracker")}>
              View application
            </button>
          ) : !me || sample ? (
            <button
              className="black big"
              onClick={() =>
                j.sample ? run("demo", { role: "candidate" }) : go("join")
              }
            >
              {j.sample ? "Explore candidate demo" : "Create profile"}
            </button>
          ) : (
            <button className="black big" onClick={() => set(true)}>
              Review & apply <ArrowRight />
            </button>
          )}
        </>
      )}
    </Sheet>
  );
}
export function Score({ entry: e, j }: { entry: Entry; j: Job }) {
  return (
    <div className="inset stack">
      <div className="between">
        <h3>{e.score === null ? "Awaiting evidence" : e.score + "/100"}</h3>
        <small>{e.coverage}% evidence coverage</small>
      </div>
      {j.skills.map((s, i) => (
        <div key={s} className="between">
          <span>
            {s} · {j.weights[i]}%
            {e.skillRanks?.[i].rank ? (
              <small>
                {standing(e.skillRanks[i].rank, e.skillRanks[i].count)}
              </small>
            ) : null}
          </span>
          <b>{e.scores[i] ?? "Pending"}</b>
        </div>
      ))}
      <small>
        {e.withdrawn
          ? "Withdrawn · Excluded from comparisons"
          : e.score !== null
            ? standing(e.rank, e.count) + " · Same evidence coverage"
            : "Ranking begins with your first scored skill."}{" "}
        Rankings are advisory.
      </small>
    </div>
  );
}
export function Tracker({ target }: { target: string }) {
  const { data, go, run, busy } = useApp();
  const [current, pick] = useState(target);
  const [query, search] = useState("");
  const filtered = data.entries.filter((e) => {
    const j = data.jobs.find((j) => j.id === e.job);
    return [j?.title, j?.company, currentStatus(e)]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  });
  const selected = filtered.find((e) => e.id === current) ?? filtered[0];
  return (
    <section className="desk tracker">
      <div className="pageTitle">
        <h1>Applications</h1>
        <small>
          {data.entries.length} total ·{" "}
          {data.entries.filter((e) => nextDue(e)).length} awaiting feedback
        </small>
      </div>
      {!data.entries.length && (
        <Blank>
          Once you apply, follow decisions and feedback here.
          <button onClick={() => go("work")}>
            Discover roles <ArrowRight />
          </button>
        </Blank>
      )}
      {!!data.entries.length && (
        <div className="caseLayout">
          <div className="caseList">
            <input
              type="search"
              value={query}
              onChange={(ev) => search(ev.target.value)}
              placeholder="Search role, company or status"
              aria-label="Search applications"
            />
            <div>
              {filtered.map((e) => {
                const j = data.jobs.find((r) => r.id === e.job)!;
                return (
                  <button
                    key={e.id}
                    aria-pressed={selected.id === e.id}
                    onClick={() => pick(e.id)}
                  >
                    <Mark j={j} />
                    <span>
                      {j.title}
                      <small>
                        {j.company} · {currentStatus(e)}
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                );
              })}
            </div>
            {!filtered.length && (
              <button onClick={() => search("")}>
                No matches · Clear search
              </button>
            )}
          </div>
          {filtered
            .filter((e) => e === selected)
            .map((e) => {
              const j = data.jobs.find((j) => j.id === e.job)!;
              return (
                <article key={e.id} className="panel stack">
                  <Heading j={j} />
                  <div className="between">
                    <b>{currentStatus(e)}</b>
                    <small>Applied {date(e.created)}</small>
                  </div>
                  <Score entry={e} j={j} />
                  {!e.withdrawn && (
                    <button
                      className="white"
                      onClick={() => go("leaderboard", e.job)}
                    >
                      <ChartNoAxesColumn /> Compare skill rankings{" "}
                      <ArrowRight />
                    </button>
                  )}
                  <Evidence entry={e} job={j} />
                  <Changes j={j} e={e} />
                  <Audit j={j} e={e} />
                  {e.note ? (
                    <>
                      <h3>
                        {e.original
                          ? "Original screening feedback"
                          : "Screening feedback"}
                      </h3>
                      <p className="bubble">{e.note}</p>
                      {e.review ? (
                        <>
                          <p className="bubble mine">{e.review}</p>
                          {e.answer ? (
                            <p className="bubble">{e.answer}</p>
                          ) : (
                            <Deadline due={e.reviewDue!} />
                          )}
                        </>
                      ) : (
                        <details>
                          <summary>Request a factual review</summary>
                          <form
                            className="stack"
                            onSubmit={(ev) => {
                              ev.preventDefault();
                              void run("review", {
                                id: e.id,
                                message: new FormData(ev.currentTarget).get(
                                  "message",
                                ),
                              });
                            }}
                          >
                            <Note
                              title="What evidence should be rechecked?"
                              name="message"
                            />
                            <button disabled={busy} className="black">
                              Send request
                            </button>
                          </form>
                        </details>
                      )}
                    </>
                  ) : (
                    !e.withdrawn && <Deadline due={e.due} />
                  )}
                  {!e.withdrawn && (
                    <>
                      <Thread e={e} j={j} />
                    </>
                  )}
                  <Rounds e={e} />
                </article>
              );
            })}
        </div>
      )}
    </section>
  );
}
export function Thread({ e, j }: { e: Entry; j: Job }) {
  const { data, run, busy } = useApp();
  const [draft, write] = useState("");
  if (e.status !== "Shortlisted") return null;
  const me = data.me!,
    candidate = me.role === "candidate";
  const name = candidate
    ? j.sample
      ? leads[j.mark % 4]
      : j.company
    : e.profile.name;
  return (
    <section className="thread stack">
      <div className="between">
        <div className="row lead compact">
          {candidate && j.sample && <Photo index={j.mark} />}
          <b>Chat with {name}</b>
        </div>
        <button
          className="link"
          type="button"
          disabled={busy}
          onClick={() => run("state")}
        >
          Refresh
        </button>
      </div>
      {me.demo && <small>Shared demo · Use fictional details only.</small>}
      {(e.messages || []).map((m, i) => (
        <p key={i} className={"bubble" + (m.role === me.role ? " mine" : "")}>
          {m.text}
          <small>
            {m.role === me.role ? "You" : name} · {date(m.time)}
          </small>
        </p>
      ))}
      <form
        className="row"
        onSubmit={async (ev) => {
          ev.preventDefault();
          if (await run("message", { id: e.id, message: draft })) write("");
        }}
      >
        <input
          aria-label="Message"
          placeholder="Write a message…"
          required
          maxLength={800}
          value={draft}
          onChange={(ev) => write(ev.target.value)}
        />
        <button
          className="black"
          aria-label="Send message"
          disabled={busy || !draft.trim()}
        >
          <ArrowRight />
        </button>
      </form>
    </section>
  );
}
export function Deadline({ due }: { due: string }) {
  return (
    <small>
      <Clock3 />{" "}
      {+new Date(due) < Date.now()
        ? "Overdue · Still open since "
        : "Response due by "}
      {date(due)} IST
    </small>
  );
}
export function Passport() {
  const { data, run, busy, go } = useApp();
  const [path, choose] = useState(-1),
    [practice, set] = useState(false),
    [result, finish] = useState(-1);
  function begin(i: number, p: boolean) {
    choose(i);
    set(p);
    finish(-1);
  }
  return (
    <section className="desk passportPage">
      <div className="pageTitle">
        <h1>Skills Passport</h1>
        <small>
          <EyeOff /> Private until shared
        </small>
      </div>
      <div className="passCover">
        <div>
          <small>OPEN HIRE / SKILLS RECORD</small>
          <h2>{data.me!.profile.name}</h2>
          <span>{paths[preferencesFor(data.me!.profile).path]}</span>
        </div>
        <div>
          <strong>{data.credentials?.filter(active).length ?? 0}</strong> Active
          credentials
        </div>
        <div>
          <strong>{data.practice?.length ?? 0}</strong> Recent practices
        </div>
      </div>
      <p>
        Explore five career paths. These short sample checks demonstrate
        scoring. They aren’t verified credentials. Practice stays private.
      </p>
      <div className="pathGrid">
        {paths.map((s, i) => {
          const Icon = [CodeXml, ChartColumn, Workflow, Megaphone, Handshake][
            i
          ];
          const evidence = best(data.results, i),
            stat = data.stats.find((r) => r.path === i),
            latest = data.results.find((r) => r.path === i);
          const next = latest ? +new Date(latest.taken) + 30 * day : 0;
          return (
            <article className="panel stack" key={s}>
              <div className="pathTitle">
                <Icon />
                <h3>{s}</h3>
              </div>
              <Exam path={i} />
              <button
                className="white"
                onClick={() => go("leaderboard", "career:" + i)}
              >
                <ChartNoAxesColumn /> Career leaderboard
              </button>
              <div className="between">
                {skillSets[i][0]} sample
                <b>{evidence ? evidence.score + "/100" : "No result"}</b>
              </div>
              {evidence && stat && (
                <div className="inset stack">
                  <small>Private career leaderboard</small>
                  <b>{standing(stat.rank, stat.count)}</b>
                  <small>
                    Valid through{" "}
                    {date(validUntil(evidence.taken).toISOString())} · Best
                    active score
                  </small>
                </div>
              )}
              <div className="row">
                <button className="white" onClick={() => begin(i, true)}>
                  Practice
                </button>
                <button
                  disabled={next > Date.now()}
                  className="black"
                  onClick={() => begin(i, false)}
                >
                  {next > Date.now() ? "Retake " + date(next) : "Take check"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {path >= 0 && (
        <Sheet close={() => choose(-1)}>
          <h2>{skillSets[path][0]}</h2>
          <small>
            {practice
              ? "Private practice · Nothing saved"
              : "Sample score saved for 12 months · Retake after 30 days"}
          </small>
          {result >= 0 ? (
            <>
              <h3>{result} of 3 correct</h3>
              {tests[path].map(([q, ...opts], i) => (
                <p key={q}>
                  {q}
                  <br />
                  <b>{opts[[1, 0, 2][i]]}</b>
                </p>
              ))}
              <button className="black" onClick={() => choose(-1)}>
                Finish
              </button>
            </>
          ) : (
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const answers = tests[path].map((_, i) =>
                  Number(f.get(String(i))),
                );
                if (practice)
                  finish(answers.filter((v, i) => v === [1, 0, 2][i]).length);
                else if (await run("assess", { path, answers })) choose(-1);
              }}
            >
              {tests[path].map(([q, ...opts], i) => (
                <fieldset key={q}>
                  <legend>{q}</legend>
                  {opts.map((s, k) => (
                    <label className="agree" key={s}>
                      <input required type="radio" name={String(i)} value={k} />
                      {s}
                    </label>
                  ))}
                </fieldset>
              ))}
              <button disabled={busy} className="black">
                {practice ? "Check answers" : "Save result"}
              </button>
            </form>
          )}
        </Sheet>
      )}
    </section>
  );
}
