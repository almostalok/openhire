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
function ResumeEditor({
  profile,
  apply,
  close,
}: {
  profile: Profile;
  apply?: (p: Profile) => void;
  close: () => void;
}) {
  const { data } = useApp(),
    file = useRef<HTMLInputElement>(null);
  const [text, write] = useState(""),
    [draft, show] = useState<ReturnType<typeof resumeDraft> | null>(null);
  const [skills, pick] = useState<string[]>([]),
    [selected, useLines] = useState<string[]>([]);
  const [busy, lock] = useState(false),
    [error, warn] = useState(""),
    [source, label] = useState("");
  const canAI = data.ai && data.me?.role === "candidate";
  const chosen = selected.join(" ");
  const merged = Array.from(
    new Map(
      [...profile.skills.split(","), ...skills]
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => [s.toLowerCase(), s]),
    ).values(),
  ).join(", ");
  function preview(raw: string) {
    if (raw.length > 60000) {
      warn("Paste a shorter excerpt of up to 60,000 characters.");
      return;
    }
    if (raw.trim().length < 12) {
      warn(
        "No readable résumé found. For scanned documents, paste text instead.",
      );
      return;
    }
    const d = resumeDraft(raw, profile.name);
    write(raw);
    show(d);
    pick([]);
    useLines([]);
    warn("");
    label("");
  }
  async function rank() {
    lock(true);
    warn("");
    try {
      const r = await ask({
        mode: "draft",
        cloud: true,
        snippets: draft!.projects,
      });
      if (r.source !== "Gemini" || !r.selected?.length) {
        warn("AI selection unavailable. Choose the excerpts yourself.");
        return;
      }
      useLines(r.selected);
      label("Gemini suggested these excerpts. Check them before continuing.");
    } catch {
      warn("Could not suggest excerpts. Choose them manually.");
    } finally {
      lock(false);
    }
  }
  return (
    <Sheet close={close}>
      <h2>Import a résumé</h2>
      <small>
        <ShieldCheck /> Your file stays in this browser. Only approved profile
        fields are saved.
      </small>
      {!draft ? (
        <>
          <input
            hidden
            ref={file}
            type="file"
            accept=".pdf,.docx,.txt"
            onChange={async (ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = "";
              if (!f) return;
              lock(true);
              warn("");
              try {
                preview(await readResume(f));
              } catch {
                warn(
                  "Couldn’t read that file. Use an unlocked, text-based PDF up to 12 pages, DOCX or TXT under 5 MB, or paste the text.",
                );
              } finally {
                lock(false);
              }
            }}
          />
          <button
            type="button"
            className="fileBox"
            disabled={busy}
            onClick={() => file.current?.click()}
          >
            <FileUp />
            <b>{busy ? "Reading file…" : "Choose a file"}</b>
            <small>PDF, DOCX or TXT · Up to 5 MB</small>
          </button>
          <label>
            Or paste résumé text
            <textarea
              value={text}
              maxLength={60000}
              disabled={busy}
              placeholder="Paste skills and project descriptions…"
              onChange={(ev) => write(ev.target.value)}
            />
          </label>
          <button
            type="button"
            className="black"
            disabled={busy || !text.trim()}
            onClick={() => preview(text)}
          >
            Review suggestions <ArrowRight />
          </button>
          <button
            className="link"
            disabled={busy}
            type="button"
            onClick={() => preview(example)}
          >
            Try a fictional résumé
          </button>
        </>
      ) : (
        <>
          <small>
            Choose only skills you can demonstrate. Check each excerpt for
            identifying details. {draft.excluded} potentially identifying lines
            excluded.
          </small>
          <h3>Skills found</h3>
          <div className="chips">
            {draft.skills.map((s) => (
              <button
                type="button"
                key={s}
                aria-pressed={skills.includes(s)}
                className={skills.includes(s) ? "active" : ""}
                onClick={() =>
                  pick(
                    skills.includes(s)
                      ? skills.filter((x) => x !== s)
                      : [...skills, s],
                  )
                }
              >
                {skills.includes(s) ? <Check /> : <Plus />}
                {s}
              </button>
            ))}
            {!draft.skills.length && (
              <small>No recognized skills. Enter skills by hand.</small>
            )}
          </div>
          <h3>Project excerpts</h3>
          {draft.projects.map((s, i) => (
            <label key={i} className="agree excerpt">
              <input
                type="checkbox"
                disabled={busy}
                checked={selected.includes(s)}
                onChange={() =>
                  useLines(
                    selected.includes(s)
                      ? selected.filter((x) => x !== s)
                      : [...selected, s],
                  )
                }
              />
              {s}
            </label>
          ))}
          {!draft.projects.length && (
            <small>
              No clear project statements found. Write a project manually or
              edit your text.
            </small>
          )}
          {!!draft.projects.length && canAI && (
            <details>
              <summary>
                <Sparkles /> Ask AI to select evidence
              </summary>
              <p>
                Check all project excerpts above. This sends them and your saved
                career path to Google Gemini. Remove identifying details first.
              </p>
              <button
                type="button"
                disabled={busy}
                className="white"
                onClick={rank}
              >
                {busy ? "Selecting…" : "Send excerpts to Gemini"}
              </button>
            </details>
          )}
          {source && <small>{source}</small>}
          {merged.length > 200 || chosen.length > 600 ? (
            <small className="notice">
              Select fewer items. Use up to 200 skill characters and 600 project
              characters.
            </small>
          ) : null}
          {apply ? (
            <>
              <small>
                {profile.project && chosen
                  ? "The selected text replaces your project draft. "
                  : ""}
                Your existing skills stay selected. Review the draft before
                saving.
              </small>
              <button
                type="button"
                className="black big"
                disabled={
                  busy ||
                  (!skills.length && !chosen) ||
                  merged.length > 200 ||
                  chosen.length > 600
                }
                onClick={() =>
                  apply({
                    ...profile,
                    skills: merged,
                    project: chosen || profile.project,
                  })
                }
              >
                Use selected details <Check />
              </button>
            </>
          ) : (
            <div className="inset stack">
              <b>Private preview</b>
              <small>{skills.join(", ") || "Select skills to preview"}</small>
              <p>{chosen}</p>
              <small>
                Demo previews aren’t saved. Use a personal account to update
                your profile.
              </small>
            </div>
          )}
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={() => {
              show(null);
              warn("");
            }}
          >
            Edit text or choose another file
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
    </Sheet>
  );
}
