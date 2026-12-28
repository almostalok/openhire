import { OrbitArt } from "./orbit";
import { useState } from "react";
import { ImportResume } from "./resume";
import { privateLine } from "../shared/portfolio";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  EyeOff,
  ShieldCheck,
  Building2,
  UserRound,
  CodeXml,
  ChartColumn,
  Workflow,
  Megaphone,
  Handshake,
  MapPin,
} from "lucide-react";
import {
  paths,
  skillSets,
  preferencesFor,
  type Profile,
  type Preferences,
} from "../shared/catalog";
import { useApp, Wordmark, Logo, Photo, Input, Note } from "./ui";

const icons = [CodeXml, ChartColumn, Workflow, Megaphone, Handshake];
const emptyForm: Profile = {
  name: "",
  project: "",
  skills: "",
  years: 0,
  pay: 0,
};
const modes = ["Any", "Remote", "Hybrid", "On-site"] as const;
const types = ["Both", "Full-time", "Internship"] as const;
export function Join({ screen }: { screen: string }) {
  const { go, run, busy, data } = useApp();
  const login = screen === "login",
    edit = screen === "edit";
  const [team, switchTeam] = useState(screen === "hire"),
    [step, setStep] = useState(0);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const [company, setCompany] = useState(""),
    [lead, setLead] = useState(""),
    [position, setPosition] = useState("");
  const [form, setForm] = useState<Profile>(
    edit ? data.me!.profile : emptyForm,
  );
  const [prefs, prefer] = useState<Preferences>(() => preferencesFor(form));
  const [error, warn] = useState("");
  const [reset, setReset] = useState(0),
    [code, setCode] = useState("");
  const skills = form.skills
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  const last = login ? 0 : team ? 1 : 3;
  const title = login
    ? "Welcome back"
    : team
      ? ["Who’s hiring?", "Start hiring"][step]
      : [
          "Which career interests you?",
          "What can you do?",
          "Show your work",
          "Your recruiter view",
        ][step];

  function advance(n: number) {
    warn("");
    setStep(n);
    window.scrollTo(0, 0);
  }
  function back() {
    if (step) advance(step - 1);
    else go(edit ? "profile" : "home");
  }
  function choice(key: "kind" | "mode", values: readonly string[]) {
    return (
      <div className="chips choice">
        {values.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={prefs[key] === v}
            className={prefs[key] === v ? "active" : ""}
            onClick={() => prefer({ ...prefs, [key]: v })}
          >
            {v}
          </button>
        ))}
      </div>
    );
  }
  return (
    <main className={"join candidateSetup entryStudio"}>
      <header>
        {team || login ? <Logo /> : <Wordmark />}
        <button type="button" className="white" onClick={back}>
          <ArrowLeft /> Back
        </button>
      </header>
      <section className={"setup" + (login ? " signin" : "")}>
        {login && (
          <aside className="returnCover">
            <small>OPEN HIRE / SIGN IN</small>
            <h2>
              Pick up where
              <br />
              you left off<span>✳</span>
            </h2>
          </aside>
        )}
        {!login && !team && (
          <aside className="journey">
            <OrbitArt compact />
            <div>
              <h2>
                Let’s build
                <br />
                your profile.
              </h2>
              <p>Choose a path for your career leaderboard.</p>
              <ol>
                {[
                  "Career path",
                  "Skills & preferences",
                  "Project & experience",
                  "Review & finish",
                ].map((label, i) => (
                  <li
                    key={label}
                    aria-current={step === i ? "step" : undefined}
                  >
                    <button disabled={i >= step} onClick={() => advance(i)}>
                      <span>{step > i ? <Check /> : i + 1}</span>
                      {label}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        )}
        <form
          className="panel stack"
          key={step}
          onSubmit={(e) => {
            e.preventDefault();
            if (login) {
              if (reset === 1) {
                void run("requestRecovery", { email }).then((ok) => {
                  if (ok) setReset(2);
                });
                return;
              }
              if (reset === 2) {
                void run("recover", { email, password, code }).then((ok) => {
                  if (ok) {
                    setPassword("");
                    setCode("");
                    setReset(3);
                  }
                });
                return;
              }
              void run("login", { email, password });
              return;
            }
            if (
              team &&
              !step &&
              ![company, lead, position].every((s) => s.trim())
            ) {
              warn("Enter a team name, public name and job title.");
              return;
            }
            if (
              !team &&
              step === 1 &&
              (!form.name.trim() ||
                skills.join(", ").length < 2 ||
                skills.join(", ").length > 200)
            ) {
              warn(
                "Enter your name and at least one skill. Keep the skill list under 200 characters.",
              );
              return;
            }
            if (!team && step === 2 && form.project.trim().length < 12) {
              warn("Add a few more details about your work.");
              return;
            }
            if (
              !team &&
              step > 0 &&
              step < 3 &&
              privateLine(step === 1 ? form.skills : form.project, form.name)
            ) {
              warn(
                "Remove identifying details, contact information or school references before continuing.",
              );
              return;
            }
            if (step < last) {
              advance(step + 1);
              return;
            }
            const profile = {
              ...form,
              skills: skills.join(", "),
              preferences: prefs,
            };
            if (edit) void run("profile", { profile });
            else
              void run(
                "register",
                team
                  ? {
                      role: "employer",
                      email,
                      password,
                      company,
                      recruiter: { lead, position },
                    }
                  : { role: "candidate", email, password, profile },
              );
          }}
        >
          {!login && (
            <div className="row setupProgress">
              <div className="progress">
                {Array.from({ length: last + 1 }, (_, i) => (
                  <span key={i} className={i <= step ? "filled" : ""} />
                ))}
              </div>
              <small>
                Step {step + 1} of {last + 1}
              </small>
            </div>
          )}
          {!step && !login && !edit && team && (
            <div className="tabs">
              <button
                type="button"
                aria-pressed={!team}
                className={team ? "" : "active"}
                onClick={() => {
                  switchTeam(false);
                  warn("");
                }}
              >
                <UserRound />
                Find work
              </button>
              <button
                type="button"
                aria-pressed={team}
                className={team ? "active" : ""}
                onClick={() => {
                  switchTeam(true);
                  warn("");
                }}
              >
                <Building2 />
                Hire talent
              </button>
            </div>
          )}
          <h1>{reset === 1 || reset === 2 ? "Reset password" : title}</h1>
          {reset === 3 && (
            <p role="status">Password changed. Sign in again on each device.</p>
          )}
          {reset === 2 && (
            <p role="status">
              If an account exists, a code was requested. Check your inbox and
              enter it within 10 minutes.
            </p>
          )}
          {login && !reset && (
            <p>Sign in to your candidate or employer account.</p>
          )}
          {!team && !login && step === 0 && (
            <>
              {" "}
              <p>
                This sets your job feed and career leaderboard. You can change
                it anytime.
              </p>
            </>
          )}
          {!team && !login && step === 0 && (
            <ImportResume
              profile={form}
              apply={(draft) => {
                setForm(draft);
                advance(1);
              }}
            />
          )}
          {!login &&
            (team ? (
              step === 0 ? (
                <>
                  <p>
                    Introduce yourself to candidates. These details will be
                    public on your roles.
                  </p>
                  <Input
                    title="Company"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Your team or company"
                  />
                  <Input
                    title="Public display name"
                    value={lead}
                    onChange={(e) => setLead(e.target.value)}
                    placeholder="Your first name"
                  />
                  <Input
                    title="Job title"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="Engineering lead"
                  />
                </>
              ) : (
                <>
                  <div className="inset stack">
                    <h3>
                      {lead} · {company}
                    </h3>
                    <p>{position}</p>
                    <small>30-day trial · No payment details required</small>
                  </div>
                  <p>
                    Publish pay and skill weights upfront. Give every applicant
                    feedback within seven days.
                  </p>
                </>
              )
            ) : step === 0 ? (
              <>
                <div className="paths">
                  {paths.map((s, i) => {
                    const I = icons[i];
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={prefs.path === i}
                        onClick={() => prefer({ ...prefs, path: i })}
                      >
                        <span>
                          <I />
                        </span>
                        {s}
                        <i>{prefs.path === i && <Check />}</i>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : step === 1 ? (
              <>
                <ImportResume profile={form} apply={setForm} />
                <Input
                  title="Your name"
                  autoComplete="name"
                  placeholder="Hidden until shortlisting"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                <div className="stack compact">
                  <b>{paths[prefs.path]} skills</b>
                  <div className="chips">
                    {skillSets[prefs.path].map((s) => {
                      const has = skills.some(
                        (v) => v.toLowerCase() === s.toLowerCase(),
                      );
                      return (
                        <button
                          type="button"
                          aria-pressed={has}
                          key={s}
                          className={has ? "active" : ""}
                          onClick={() =>
                            setForm({
                              ...form,
                              skills: (has
                                ? skills.filter(
                                    (v) => v.toLowerCase() !== s.toLowerCase(),
                                  )
                                : [...skills, s]
                              ).join(", "),
                            })
                          }
                        >
                          {has ? <Check /> : <Plus />}
                          {s}
                        </button>
                      );
                    })}
                  </div>
                  <Input
                    title="Skills, separated by commas"
                    maxLength={200}
                    minLength={2}
                    placeholder="Choose above or enter your own"
                    value={form.skills}
                    onChange={(e) =>
                      setForm({ ...form, skills: e.target.value })
                    }
                  />
                </div>
                <div className="stack compact">
                  <b>Work mode</b>
                  {choice("mode", modes)}
                  <b>Role type</b>
                  {choice("kind", types)}
                </div>
                <small>
                  <EyeOff /> Work preferences are private. They only change role
                  order.
                </small>
              </>
            ) : step === 2 ? (
              <>
                <Note
                  title="A project you’re proud of"
                  maxLength={600}
                  placeholder="What did you build? What changed because of your work?"
                  value={form.project}
                  onChange={(e) =>
                    setForm({ ...form, project: e.target.value })
                  }
                />
                {edit && (
                  <>
                    <button
                      type="button"
                      className="white"
                      disabled={busy}
                      onClick={() => run("draft", { text: form.project })}
                    >
                      Save private project draft
                    </button>
                    {data.workspace?.draft && (
                      <button
                        type="button"
                        className="link"
                        onClick={() =>
                          setForm({ ...form, project: data.workspace!.draft! })
                        }
                      >
                        Restore saved draft
                      </button>
                    )}
                  </>
                )}
                <small>
                  Class projects count. Leave out your name, school, links and
                  contact details.
                </small>
                <div className="pair">
                  <Input
                    title="Years of experience"
                    type="number"
                    min={0}
                    max={60}
                    step={0.5}
                    defaultValue={form.years}
                    onChange={(e) =>
                      setForm({ ...form, years: +e.target.value })
                    }
                  />
                  <Input
                    title="Minimum fixed ₹L/yr"
                    type="number"
                    min={0}
                    max={500}
                    step="0.01"
                    defaultValue={form.pay}
                    onChange={(e) => setForm({ ...form, pay: +e.target.value })}
                  />
                </div>
                <small>
                  <EyeOff /> Only budget fit is shown. Enter 0 to skip.
                </small>
              </>
            ) : (
              <>
                <div className="inset stack">
                  <h3>
                    <ShieldCheck /> Anonymous candidate
                  </h3>
                  <div className="chips">
                    {skills.map((s, i) => (
                      <span key={i}>{s}</span>
                    ))}
                  </div>
                  <p>{form.project}</p>
                  <small>{form.years} years of experience</small>
                </div>
                <small>
                  Check your text for identifying details. Your name and email
                  appear after shortlisting. Your salary minimum stays private.
                </small>
                <label className="agree">
                  <input type="checkbox" required /> I approve this profile for
                  future applications.
                </label>
              </>
            ))}
          {step === last && !edit && (
            <>
              <Input
                title="Email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {reset === 2 && (
                <Input
                  title="Reset code"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              )}
              {reset !== 1 && (
                <Input
                  title={reset === 2 ? "New password" : "Password"}
                  type="password"
                  minLength={10}
                  maxLength={160}
                  placeholder="At least 10 characters"
                  autoComplete={
                    login && reset !== 2 ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              )}
            </>
          )}
          {error && (
            <p role="alert" className="notice">
              {error}
            </p>
          )}
          <button type="submit" className="black big" disabled={busy}>
            {login
              ? reset === 1
                ? "Send reset code"
                : reset === 2
                  ? "Change password"
                  : "Log in"
              : step < last
                ? "Continue"
                : team
                  ? "Create workspace"
                  : edit
                    ? "Save profile"
                    : "Approve & join"}
            <ArrowRight />
          </button>
          {login && (
            <button
              className="link"
              disabled={busy}
              type="button"
              onClick={() => {
                setPassword("");
                setCode("");
                setReset(reset === 1 || reset === 2 ? 0 : 1);
              }}
            >
              {reset === 1 || reset === 2
                ? "Back to sign in"
                : "Forgot password?"}
            </button>
          )}
          {!edit && (!step || step === last) && (
            <button
              type="button"
              className="link"
              onClick={() => go(login ? "join" : "login")}
            >
              {login ? "Create an account" : "Already registered? Log in"}
            </button>
          )}
          {!team && !login && !edit && !step && (
            <button
              className="link switchHire"
              type="button"
              onClick={() => switchTeam(true)}
            >
              Hiring instead? Set up a team
            </button>
          )}
        </form>
        {!login && team && (
          <section className="setupSide" aria-live="polite">
            <div className="stack">
              <div className="intro">
                {[0, 1, 2].map((i) => (
                  <Photo key={i} index={i} />
                ))}
              </div>
              <h2>Skills first. Names later.</h2>
              <p>
                Start with anonymous projects and skills. Shortlist someone to
                unlock their name and start a conversation.
              </p>
            </div>
          </section>
        )}
      </section>
    </main>
  );
}
