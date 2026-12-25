import { useState, useRef } from "react";
import {
  FileUp,
  Check,
  Plus,
  ShieldCheck,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { Profile } from "../shared/catalog";
import { resumeDraft } from "../shared/portfolio";
import { readResume } from "../shared/read-resume";
import { ask } from "./request";
import { useApp, Sheet } from "./ui";
const example =
  "Sample Candidate\nEmail candidate@example.org\nSkills — SQL, JavaScript, React, Excel\nBuilt an accessible React dashboard to explore bus arrival times.\nWrote SQL queries to compare delays across 14 routes.";
export function ImportResume({
  profile,
  apply,
}: {
  profile: Profile;
  apply?: (p: Profile) => void;
}) {
  const [open, set] = useState(false);
  return (
    <>
      <button className="resumeLaunch" type="button" onClick={() => set(true)}>
        <span>
          <FileUp />
        </span>
        <span>
          <b>Import a résumé</b>
          <small>PDF, DOCX, TXT or paste text</small>
        </span>
        <ArrowRight />
      </button>
      {open && (
        <ResumeEditor
          profile={profile}
          close={() => set(false)}
          apply={
            apply
              ? (p) => {
                  apply(p);
                  set(false);
                }
              : undefined
          }
        />
      )}
    </>
  );
}
