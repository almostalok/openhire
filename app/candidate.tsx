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
