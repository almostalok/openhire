"use client";
import { LeaderboardPreview, MiniBoard } from "./leaderboard";
import { Rankings } from "./rankings";
import { Wordmark } from "./ui";
import { useRef, useEffect, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  BriefcaseBusiness,
  ChevronRight,
  Compass,
  Bookmark,
  UserRound,
  PanelsTopLeft,
  Trophy,
  Files,
  BookOpen,
  LogOut,
  RefreshCw,
  Plus,
} from "lucide-react";
import {
  Job,
  empty,
  range,
  Model,
  paths,
  preferencesFor,
} from "../shared/catalog";
import { Arrows, Logo, Photo, Mark, Store, age, leads, useApp } from "./ui";
import { Join } from "./join";
import { CareerCoach } from "./career";
import { Sparkles, ShieldCheck } from "lucide-react";
import { Discover, Details, Tracker, Passport } from "./candidate";
import { Applicants, PostJob } from "./employer";
import { Updates } from "./updates";
import { AccountTools, Partners } from "./platform";
export default function Page() {
  const [data, set] = useState<Model>(empty),
    [screen, change] = useState("loading"),
    [busy, lock] = useState(false),
    [job, open] = useState<Job | null>(null),
    [error, fail] = useState("");
  const screenFocus = useRef("");
  const started = useRef(false),
    working = useRef(false),
    pendingRole = useRef<Job | null>(null);
  function go(s: string) {
    open(null);
    fail("");
    change(s);
    window.scrollTo(0, 0);
  }
  async function run(action: string, b: any = {}) {
    if (working.current) return false;
    working.current = true;
    lock(true);
    fail("");
    try {
      const r = await fetch(
        "/api/" + action,
        action === "state"
          ? { cache: "no-store" }
          : {
              method: "POST",
              headers: {
                "content-type": "application/json",
                "x-open-hire": "web",
              },
              body: JSON.stringify(b),
            },
      );
      const result = await r.json();
      if (!r.ok) throw Error(result.message || "Please try again.");
      if (action === "requestRecovery" || action === "recover") return true;
      set(result);
      if (
        ["login", "register", "demo", "logout"].includes(action) ||
        screen === "loading"
      ) {
        go(result.me ? "work" : "home");
        if (
          action === "register" &&
          result.me?.role === "candidate" &&
          pendingRole.current
        )
          open(pendingRole.current);
        if (action === "demo" && result.me?.role === "candidate" && job?.sample)
          open(job);
        pendingRole.current = null;
      }
      if (action === "profile") go("work");
      return true;
    } catch (e) {
      if (action === "apply" && e instanceof TypeError) {
        try {
          const receipt: Model = await (
            await fetch("/api/state", { cache: "no-store" })
          ).json();
          if (
            receipt.me?.id === data.me?.id &&
            receipt.entries.some((entry) => entry.job === b.id)
          ) {
            set(receipt);
            return true;
          }
        } catch {}
        fail(
          "Submission not confirmed. Check Applications or retry safely when you’re online.",
        );
        return false;
      }
      if (screen === "loading") change("home");
      fail(e instanceof Error ? e.message : "Unable to connect.");
      return false;
    } finally {
      working.current = false;
      lock(false);
    }
  }
  useEffect(() => {
    if (started.current) return;
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    started.current = true;
    const params = new URLSearchParams(location.search),
      demo = params.get("demo"),
      start = params.get("start"),
      view = params.get("view");
    if (demo || start) history.replaceState(null, "", "/");
    if (demo)
      void run("demo", { role: demo }).then((ok) => {
        if (
          ok &&
          view &&
          (demo === "candidate"
            ? [
                "tracker",
                "passport",
                "saved",
                "coach",
                "profile",
                "leaderboard",
                "career",
              ]
            : ["profile", "post"]
          ).includes(view)
        ) {
          if (view === "career") screenFocus.current = "career";
          go(view === "career" ? "leaderboard" : view);
        }
      });
    else
      void run("state").then((ok) => {
        if (ok && view === "jobs") {
          go("jobs");
          return;
        }
        if (start && ok)
          go(
            start === "login"
              ? "login"
              : start === "home"
                ? "home"
                : start === "employer"
                  ? "hire"
                  : "join",
          );
      });
  }, []);
  useEffect(() => {
    const d = document.getElementById("dialog-error");
    if (d) d.textContent = error;
  }, [error]);
  return (
    <Store.Provider
      value={{
        data,
        run,
        go: (s, focus) => {
          screenFocus.current = focus ?? (s === "tracker" && job ? job.id : "");
          if (s === "join" && job && !job.sample) pendingRole.current = job;
          go(s);
        },
        open,
        busy,
      }}
    >
      {screen === "loading" ? (
        <div className="loading">
          <Logo />
        </div>
      ) : screen === "jobs" ? (
        <main className="publicJobs">
          <header>
            <Wordmark />
            <button onClick={() => go(data.me ? "work" : "login")}>
              {data.me ? "Dashboard" : "Sign in"} ↗
            </button>
          </header>
          <h1>
            Find your next <em>role.</em>
          </h1>
          {!data.listings?.length &&
            !data.jobs.some((j) => !j.closed && !j.sample) && (
              <p>No openings available yet. Check back shortly.</p>
            )}
          <Partners />
        </main>
      ) : screen === "home" ? (
        <Home />
      ) : ["login", "hire", "join", "edit"].includes(screen) ? (
        <Join screen={screen} key={screen} />
      ) : data.me ? (
        <Workspace screen={screen} screenFocus={screenFocus.current} />
      ) : (
        <Home />
      )}
      {job && <Details j={job} />}
      {error && (
        <button className="toast" role="alert" onClick={() => fail("")}>
          {error} ×
        </button>
      )}
    </Store.Provider>
  );
}
function Home() {
  const { data, go, run, open } = useApp();
  const [hire, toggle] = useState(false);
  const [menu, showMenu] = useState(false);
  const [topic, setTopic] = useState(0);
  const steps = [
    [
      "Before you apply",
      "Compare the full compensation breakdown and how much each skill counts.",
    ],
    [
      "During screening",
      "Recruiters see your approved skills and project. Your name stays private until you’re shortlisted.",
    ],
    [
      "After a decision",
      "Read the employer’s feedback, ask for a factual correction and see when a response is due.",
    ],
  ];
  const rail = useRef<HTMLDivElement>(null);
  const start = () => go(hire ? "hire" : "join");
  const jobs = data.jobs.filter((j) => !j.closed);
  const demo = jobs.some((j) => j.sample);
  async function explore(view: string) {
    if (data.me?.role === (hire ? "employer" : "candidate")) go(view);
    else if (demo && (!data.me || data.me.demo)) {
      if (await run("demo", { role: hire ? "employer" : "candidate" }))
        go(view);
    } else start();
  }
  function move(n: number) {
    const r = rail.current!;
    const max = r.scrollWidth - r.clientWidth;
    r.scrollTo({
      left:
        n === 1 && r.scrollLeft >= max - 2
          ? 0
          : n === -1 && r.scrollLeft <= 2
            ? max
            : r.scrollLeft +
              n * ((r.firstElementChild?.clientWidth || 300) + 20),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <main
      className="home launch studio"
      onKeyDown={(e) => {
        if (e.key === "Escape") showMenu(false);
      }}
    >
      <div className="mast">
        <header>
          <button aria-expanded={menu} onClick={() => showMenu(!menu)}>
            <i className="menuIcon" />
            {menu ? "Close" : "Menu"}
          </button>
          <Wordmark />
          <div className="row">
            <button onClick={() => go(data.me ? "work" : "login")}>
              {data.me ? "Dashboard" : "Login"}
            </button>
            <button onClick={start}>Join</button>
          </div>
        </header>
        <button
          className="tape"
          aria-label={hire ? "Find jobs" : "Post a job"}
          onClick={() => {
            toggle(!hire);
            showMenu(false);
          }}
        >
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} aria-hidden={i !== 0}>
              {hire
                ? "Looking for work? Find jobs"
                : "Hiring a team? Post a job"}{" "}
              ↗
            </span>
          ))}
        </button>
        {menu && (
          <div className="navList">
            {[
              "For candidates",
              "For employers",
              "Explore open roles",
              ...(jobs.length ? ["How it works"] : []),
            ].map((t, i) => (
              <button
                key={t}
                onClick={() => {
                  toggle(i === 1);
                  showMenu(false);
                  if (i === 2) {
                    go("jobs");
                    return;
                  }
                  if (i > 1)
                    requestAnimationFrame(() =>
                      document.getElementById("process")?.scrollIntoView(),
                    );
                }}
              >
                {t}
                <ArrowUpRight />
              </button>
            ))}
          </div>
        )}
      </div>
      <section className="newPoster">
        <div className="audience">
          <button aria-pressed={!hire} onClick={() => toggle(false)}>
            Find a job
          </button>
          <button aria-pressed={hire} onClick={() => toggle(true)}>
            Hire talent
          </button>
        </div>
        <h1>
          {hire ? (
            <>
              Scout talent.
              <br />
              <em>Test real skills.</em>
            </>
          ) : (
            <>
              Apply for a job.
              <br />
              <em>Know your rank.</em>
            </>
          )}
        </h1>
        <p>
          {hire
            ? "Filter applicants by skill, experience and budget. Compare anonymous profiles, then send shortlisted candidates your own assessments and questions."
            : "Apply directly on Open Hire to see where you rank among applicants. Compare scores by skill and get feedback from the hiring team."}
        </p>
        <div className="heroActions">
          <button
            onClick={() => (hire ? start() : go(data.me ? "work" : "jobs"))}
          >
            {hire ? "Post a job" : "Explore jobs"} <ArrowUpRight />
          </button>
          <button
            onClick={() =>
              hire
                ? document.getElementById("roles")?.scrollIntoView()
                : document.getElementById("leaderboard")?.scrollIntoView()
            }
          >
            {hire ? "How hiring works" : "Try the leaderboard"} ↓
          </button>
          {demo && (
            <button onClick={() => explore("work")}>Explore demo</button>
          )}
        </div>
      </section>
      {!hire && (
        <LeaderboardPreview
          visit={(screen) =>
            data.me?.role === "candidate"
              ? go("leaderboard", screen === "passport" ? "career" : "")
              : start()
          }
          signedIn={data.me?.role === "candidate"}
        />
      )}
      <section className="featured" id="roles">
        {!hire && !jobs.length && <Partners preview />}
        {(hire || jobs.length > 0 || !data.listings?.length) && (
          <>
            <div className="between">
              <h2>{hire ? "Inside the hiring process" : "Featured roles"}</h2>
              {!hire && <Arrows move={move} />}
            </div>
            {!hire ? (
              <div className="rail" ref={rail}>
                {jobs.map((j) => (
                  <button key={j.id} className="tile" onClick={() => open(j)}>
                    <div className="row">
                      <Mark j={j} />
                      <div>
                        {j.company}
                        <small>
                          {j.sample ? (
                            "Sample · "
                          ) : (
                            <span className="nativeRole">Open Hire direct</span>
                          )}
                          {age(j)}
                        </small>
                      </div>
                    </div>
                    <h3>{j.title}</h3>
                    <div className="rule" />
                    <small>
                      {j.experience} · {j.city} · {j.mode}
                    </small>
                    <div className="row lead">
                      {j.sample && <Photo index={j.mark} />}
                      {j.sample
                        ? leads[j.mark % 4] + " is hiring"
                        : (j.lead || j.company) + " is hiring"}
                    </div>
                    <div className="between">
                      <span className="circle">
                        <ArrowRight />
                      </span>
                      {range(j)}
                    </div>
                  </button>
                ))}
                {!jobs.length && (
                  <p>New roles will appear here once published.</p>
                )}
              </div>
            ) : (
              <div className="steps">
                {[
                  "Publish pay and criteria",
                  "Review anonymous profiles",
                  "Explain every decision",
                ].map((s, i) => (
                  <article className="panel" key={s}>
                    <small>0{i + 1}</small>
                    <h3>{s}</h3>
                    <p>
                      {
                        [
                          "Set the salary range, benefits and skill weights before the first application.",
                          "Compare project work and skill results. Check budget fit while keeping salary expectations private.",
                          "Give each applicant a reason and a concrete next step within seven days.",
                        ][i]
                      }
                    </p>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
        {!hire && jobs.length > 0 && <Partners preview />}
      </section>
      {!hire && jobs[0] && (
        <section className="walkthrough" id="process">
          <div>
            <h2>What employers disclose.</h2>
            {steps.map(([title, desc], i) => (
              <button
                key={title}
                onClick={() => setTopic(i)}
                aria-pressed={topic === i}
              >
                <span>0{i + 1}</span>
                <div>
                  <b>{title}</b>
                  {topic === i && <p>{desc}</p>}
                </div>
                <ChevronRight />
              </button>
            ))}
          </div>
          <div className="walkVisual">
            <article key={topic}>
              <small>
                {jobs[0].sample ? "Sample role" : "Role preview"} ·{" "}
                {jobs[0].company}
              </small>
              <h3>{jobs[0].title}</h3>
              {topic === 0 ? (
                <>
                  <strong>{range(jobs[0])}</strong>
                  {jobs[0].skills.map((skill, i) => (
                    <div className="weightRow" key={skill}>
                      <span>{skill}</span>
                      <div>
                        <i style={{ width: jobs[0].weights[i] + "%" }} />
                      </div>
                      {jobs[0].weights[i]}%
                    </div>
                  ))}
                </>
              ) : topic === 1 ? (
                <>
                  <strong>Anonymous profile</strong>
                  <p>Skills and project visible</p>
                  <p>Name and contact details hidden</p>
                  <p>Salary expectations private</p>
                </>
              ) : (
                <>
                  <strong>Feedback deadlines</strong>
                  <p>Screening decision · 7 days</p>
                  <p>Completed round · 5 days</p>
                  <p>Factual review · 5 days</p>
                </>
              )}
              <button onClick={() => open(jobs[0])}>
                Explore role <ArrowUpRight />
              </button>
            </article>
          </div>
        </section>
      )}
      <section className="horizon">
        <h2>{hire ? "Meet your next hire." : "Take the next step."}</h2>
        <button onClick={start}>
          {hire ? "Create workspace" : "Join Open Hire"} <ArrowUpRight />
        </button>
      </section>
      <footer className="siteFoot">
        <Wordmark />
        <button className="black" onClick={start}>
          {hire ? "Start hiring" : "Build your profile"} <ArrowRight />
        </button>
      </footer>
    </main>
  );
}
const candidate = [
  ["work", "Discover", Compass],
  ["saved", "Saved", Bookmark],
  ["tracker", "Applications", Files],
  ["leaderboard", "Ranks", Trophy],
  ["passport", "Passport", BookOpen],
  ["coach", "Coach", Sparkles],
] as const;
const employer = [
  ["work", "Applicants", PanelsTopLeft],
  ["post", "Post a job", Plus],
  ["profile", "Account", UserRound],
] as const;
function Workspace({
  screen,
  screenFocus,
}: {
  screen: string;
  screenFocus: string;
}) {
  const [target, select] = useState({ id: "", version: 0 });
  const {
    data: { me, entries, saved },
    go,
    run,
    busy,
  } = useApp();
  if (!me) return null;
  const team = me.role === "employer";
  return (
    <main className={team ? "workspace talent hiring" : "workspace talent"}>
      <header>
        {team ? <Logo /> : <Wordmark />}
        <nav aria-label="Main">
          {(team ? employer : candidate).map(([s, t, I]) => (
            <button
              key={s}
              aria-current={s === screen ? "page" : undefined}
              className={s === screen ? "active" : ""}
              onClick={() => {
                select({ id: "", version: target.version + 1 });
                go(s);
              }}
            >
              <I />
              {t}
            </button>
          ))}
        </nav>
        <div className="row">
          <Updates
            visit={(e) => {
              select({ id: e.id, version: target.version + 1 });
              go(team ? "work" : "tracker");
            }}
          />
          <button
            aria-label="Refresh data"
            disabled={busy}
            className="circle refresh"
            onClick={() => run("state")}
          >
            <RefreshCw />
          </button>
          <button
            className="white who"
            aria-label={
              team ? undefined : "Open profile for " + me.profile.name
            }
            onClick={() => go("profile")}
          >
            {!team && (
              <span className="initials">
                {me.profile.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((v) => v[0])
                  .join("")
                  .toUpperCase()}
              </span>
            )}
            <span>
              {me.demo ? "Demo · " : ""}
              {team ? me.company : me.profile.name.split(" ")[0]}
            </span>
          </button>
        </div>
      </header>
      {screen === "profile" ? (
        <section className="desk identity">
          <aside className="idCover stack">
            <small>
              {team ? "EMPLOYER / WORKSPACE" : "CANDIDATE / PRIVATE"}
            </small>
            <span aria-hidden="true">
              {(team ? me.company : me.profile.name).slice(0, 1).toUpperCase()}
            </span>
            <h1>{team ? me.company : me.profile.name}</h1>
            <p>{me.email}</p>
            <button
              className="white"
              onClick={() => go(team ? "work" : "passport")}
            >
              {team ? "Review applicants" : "Skills Passport"} <ArrowUpRight />
            </button>
          </aside>
          <div className="panel stack">
            <h2>{team ? "Company account" : "Your profile"}</h2>
            {me.demo ? (
              <>
                <p>
                  Shared local demo with fictional data. Only enter sample
                  information.
                </p>
                <button
                  className="white"
                  onClick={() =>
                    run("demo", { role: team ? "candidate" : "employer" })
                  }
                >
                  Switch to {team ? "candidate" : "employer"} demo
                </button>
              </>
            ) : team ? (
              <p>
                {Date.parse(me.trial) <= Date.now()
                  ? "Trial ended · Existing cases only"
                  : "Trial ends " +
                    new Date(me.trial).toLocaleDateString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    })}
              </p>
            ) : null}
            {!team && (
              <>
                <small className="eyebrow">Your job preferences</small>
                <h3>{paths[preferencesFor(me.profile).path]}</h3>
                <p>
                  {preferencesFor(me.profile).mode === "Any"
                    ? "Any location"
                    : preferencesFor(me.profile).mode}{" "}
                  ·{" "}
                  {preferencesFor(me.profile).kind === "Both"
                    ? "Full-time and internships"
                    : preferencesFor(me.profile).kind}
                </p>
                <div className="inset stack">
                  <b>What recruiters see</b>
                  <small>
                    Your name and contact details stay hidden during initial
                    screening.
                  </small>
                  <div className="chips">
                    {me.profile.skills.split(",").map((s, i) => (
                      <span key={i}>{s.trim()}</span>
                    ))}
                  </div>
                  <p>{me.profile.project}</p>
                </div>
                <div className="pair">
                  <button className="white" onClick={() => go("saved")}>
                    {saved.length} saved
                  </button>
                  <button className="white" onClick={() => go("tracker")}>
                    {entries.length} applied
                  </button>
                </div>
                {!me.demo && (
                  <button className="white" onClick={() => go("edit")}>
                    Edit profile & preferences
                  </button>
                )}
              </>
            )}
            <AccountTools />
            <button className="black" onClick={() => run("logout")}>
              <LogOut /> Log out
            </button>
          </div>
        </section>
      ) : team ? (
        screen === "post" ? (
          <PostJob />
        ) : (
          <Applicants key={target.version} target={target.id} />
        )
      ) : screen === "leaderboard" ? (
        <Rankings focus={screenFocus} />
      ) : screen === "coach" ? (
        <CareerCoach prompt={screenFocus} />
      ) : screen === "tracker" ? (
        <Tracker
          key={target.version + screenFocus}
          target={entries.find((e) => e.job === screenFocus)?.id ?? target.id}
        />
      ) : screen === "passport" ? (
        <Passport />
      ) : (
        <Discover key={screen} saved={screen === "saved"} />
      )}
    </main>
  );
}
