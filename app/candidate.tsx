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
