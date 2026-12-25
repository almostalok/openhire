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
