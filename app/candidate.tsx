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
