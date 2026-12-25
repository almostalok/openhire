import { useState, useRef, useEffect } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  Sparkles,
  LockKeyhole,
  Check,
  Plus,
  Target,
  FileUp,
  RotateCcw,
} from "lucide-react";
import { paths, preferencesFor, skillSets, standing } from "../shared/catalog";
import { activities, interview, extractSkills } from "../shared/portfolio";
import { ask } from "./request";
import { useApp } from "./ui";
import { ImportResume } from "./resume";
type Exchange = {
  question: string;
  answer: string;
  source: string;
  fallback?: boolean;
  cloud: boolean;
};
export function CareerCoach({ prompt = "" }: { prompt?: string }) {
  const { data, go, run, open } = useApp(),
    me = data.me!,
    profile = me.profile;
  const path = preferencesFor(profile).path;
  const [mock, change] = useState(false),
    [cloud, consent] = useState(false),
    [draft, write] = useState(prompt),
    [pending, wait] = useState(false),
    [error, warn] = useState("");
  const [chat, reply] = useState<Exchange[]>([]),
    [practice, review] = useState<Exchange[]>([]),
    [sessions, increment] = useState(0);
  const log = useRef<HTMLDivElement>(null);
  const turns = mock ? practice : chat;
  const qs = interview(path),
    done = mock && practice.length === qs.length;
  const match = extractSkills(profile.skills);
  const needed = skillSets[path].findIndex((s) => !match.includes(s));
  const i = needed < 0 ? 0 : needed,
    focus = skillSets[path][i];
  const rank = data.stats.find((r) => r.path === path);
  const roles = data.jobs.filter(
    (j) =>
      !j.closed && j.path === path && !data.entries.some((e) => e.job === j.id),
  );
  const [target, pickRole] = useState("");
  const job = roles.find((j) => j.id === target) ?? roles[0];
  const gaps =
    job?.skills
      .map((skill, i) => ({ skill, weight: job.weights[i], i }))
      .filter((v) => !match.includes(v.skill))
      .sort((a, b) => b.weight - a.weight) ?? [];
  const prompts = [
    "What should I learn next?",
    "Review my project",
    "Explain my score",
    "What feedback did I get?",
  ];
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns, pending, mock]);
  function clear() {
    if (mock) review([]);
    else reply([]);
    warn("");
    write("");
  }
  async function send(q: string) {
    if (!q.trim() || pending || done) return;
    wait(true);
    warn("");
    try {
      const r = await ask({
        mode: mock ? "interview" : "chat",
        cloud,
        question: q.trim(),
        turn: mock ? practice.length : undefined,
        previous: mock
          ? []
          : chat
              .filter((t) => t.cloud && t.source === "Gemini")
              .slice(-3)
              .map((t) => t.question.slice(0, 800)),
      });
      const item = {
        question: q.trim(),
        answer: r.answer,
        source: r.source,
        fallback: r.fallback,
        cloud,
      };
      if (mock) {
        review([...practice, item]);
        if (practice.length + 1 === qs.length) {
          if (me.demo) increment(sessions + 1);
          else await run("practice", { path });
        }
      } else reply([...chat, item]);
      write("");
    } catch (e) {
      warn(e instanceof Error ? e.message : "Try again.");
    } finally {
      wait(false);
    }
  }
  const count = me.demo
    ? sessions
    : data.practice?.filter((r) => r.path === path).length || 0;
  return (
    <section className="desk coach">
      <div className="pageTitle coachHeading">
        <h1>AI Career Coach</h1>
        <small>
          <LockKeyhole /> Private to you
        </small>
      </div>
      <div className="coachLayout">
        <div className="panel conversation">
          <div className="between">
            <div className="tabs">
              {["Ask coach", "Mock interview"].map((t, i) => (
                <button
                  disabled={pending}
                  aria-pressed={!!i === mock}
                  key={t}
                  className={!!i === mock ? "active" : ""}
                  onClick={() => {
                    change(!!i);
                    warn("");
                    write("");
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
            <button
              className="circle"
              disabled={pending}
              aria-label={mock ? "Restart interview" : "Clear chat"}
              title={mock ? "Restart interview" : "Clear chat"}
              onClick={clear}
            >
              <RotateCcw />
            </button>
          </div>
          <div className="coachLog" aria-live="polite" ref={log}>
            {!turns.length && (
              <div className="welcome">
                <span className="coachStar">
                  <Sparkles />
                </span>
                <h2>
                  {mock
                    ? "Let’s practise."
                    : "Hi, " + profile.name.split(" ")[0] + "."}
                </h2>
                <p>
                  {mock
                    ? "Three questions for " +
                      paths[path].toLowerCase() +
                      ". Get feedback after each answer. Practice never changes your ranking."
                    : "You’re exploring " +
                      paths[path].toLowerCase() +
                      ". " +
                      (needed < 0
                        ? "Let’s strengthen your evidence for " + focus + "."
                        : focus +
                          " isn’t listed on your profile. Want to practise it or work on your next application?")}
                </p>
              </div>
            )}
            {turns.map((t, k) => (
              <div className="exchange" key={k}>
                {mock && <b>{qs[k]}</b>}
                <p className="bubble mine">{t.question}</p>
                <div>
                  <small>
                    <Sparkles /> {t.source}
                    {t.fallback
                      ? " · AI unavailable, using local guidance"
                      : ""}
                  </small>
                  <p>{t.answer}</p>
                </div>
              </div>
            ))}
            {pending && <small>Preparing feedback…</small>}
            {mock && !done && (
              <div className="question">
                <small>Question {practice.length + 1} of 3</small>
                <b>{qs[practice.length]}</b>
              </div>
            )}
            {done && (
              <div className="question">
                <b>
                  <Check /> Practice complete
                </b>
                <p>
                  Review your responses above, then try again with one concrete
                  improvement.
                </p>
                <button className="white" onClick={clear}>
                  Practise again
                </button>
              </div>
            )}
          </div>
          {!mock && !turns.length && (
            <div className="promptGrid">
              {prompts.map((t) => (
                <button key={t} disabled={pending} onClick={() => send(t)}>
                  {t}
                  <ArrowUpRight />
                </button>
              ))}
            </div>
          )}
          {error && (
            <small className="notice" role="alert">
              {error}
            </small>
          )}
          {!done && (
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault();
                void send(draft);
              }}
            >
              <textarea
                aria-label={mock ? "Interview answer" : "Ask your coach"}
                disabled={pending}
                value={draft}
                maxLength={1400}
                rows={2}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    void send(draft);
                  }
                }}
                placeholder={
                  mock ? "Write your answer…" : "Ask about your next step…"
                }
                onChange={(ev) => write(ev.target.value)}
              />
              <button
                className="black"
                aria-label="Send"
                disabled={pending || !draft.trim()}
              >
                <ArrowUp />
              </button>
            </form>
          )}
          <div className="privacy">
            {data.ai ? (
              <label className="agree">
                <input
                  type="checkbox"
                  checked={cloud}
                  disabled={pending}
                  onChange={(ev) => consent(ev.target.checked)}
                />
                Use Gemini for this session
              </label>
            ) : (
              <b>Local guidance · AI unavailable</b>
            )}
            <small>
              {cloud
                ? "Google receives your text, up to 3 previous AI questions, career, matched skills, project indicators and sample score. Omit identifying details."
                : "Local guidance uses patterns and your records. Chat clears when you leave. Only practice completion is tracked."}
            </small>
          </div>
        </div>
        <div className="stack coachSide">
          {job && (
            <div className="panel stack compact roleCoach">
              <small className="eyebrow">Prepare for a role</small>
              <select
                aria-label="Role to prepare for"
                value={job.id}
                onChange={(ev) => pickRole(ev.target.value)}
              >
                {roles.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} · {j.company}
                    {j.sample ? " (sample)" : ""}
                  </option>
                ))}
              </select>
              <p>
                {gaps.length
                  ? gaps[0].skill +
                    " carries " +
                    gaps[0].weight +
                    "% of this role’s published score. It isn’t listed in your profile. " +
                    activities[path][gaps[0].i]
                  : "All listed skills appear on your profile. Prepare a project example that demonstrates each one."}
              </p>
              <button className="link" onClick={() => open(job)}>
                See role and criteria <ArrowUpRight />
              </button>
            </div>
          )}
          <div className="panel taskCard stack">
            <small className="eyebrow">
              <Target /> YOUR NEXT STEP
            </small>
            <h2>{focus}</h2>
            <p>{activities[path][i]}</p>
            <div className="skillList">
              {skillSets[path].map((s) => (
                <div key={s}>
                  <span>
                    {match.includes(s) ? <Check /> : <Plus />}
                    {s}
                  </span>
                  <small>{match.includes(s) ? "On profile" : "Explore"}</small>
                </div>
              ))}
            </div>
            <button className="white" onClick={() => go("passport")}>
              Open Skills Passport <ArrowUpRight />
            </button>
          </div>
          <div className="panel stack">
            <h3>Your progress</h3>
            <small>
              {rank
                ? standing(rank.rank, rank.count)
                : "Take a sample check to unlock comparisons."}
            </small>
            <div className="between">
              <span>Mock interviews</span>
              <b>{count}</b>
            </div>
            <small>
              {me.demo
                ? "This demo session"
                : "In your last 50 practice sessions"}{" "}
              · {paths[path]}
            </small>
          </div>
          {me.demo ? (
            <ImportResume profile={profile} />
          ) : (
            <button className="resumeLaunch" onClick={() => go("edit")}>
              <span>
                <FileUp />
              </span>
              <span>
                Update your résumé<small>Review your profile draft</small>
              </span>
              <ArrowUpRight />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
