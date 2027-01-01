import { JobFilters } from "./jobFilters";
import { allFilters, matches } from "../shared/jobFilters";
import { useState, type ReactNode, type FormEvent } from "react";
import {
  range,
  day,
  Job,
  Entry,
  paths,
  standing,
  skillSets,
  validUntil,
} from "../shared/catalog";
import {
  Credential,
  Listing,
  externalStages,
  active,
  challenges,
  tiers,
  reusable,
  assessmentVersion,
} from "../shared/platform";
import { useApp, Note, Input, date, Sheet } from "./ui";

export function Exam({ path }: { path: number }) {
  const { data, run, busy, go } = useApp();
  const list = (data.credentials || []).filter((c) => c.path === path);
  const latest = list[0];
  const next = latest ? Date.parse(latest.taken) + 30 * day : 0;
  const prompts = challenges[path];
  const source = data.credentials?.find((c) => reusable(c, path));
  const [reuse, chooseReuse] = useState(false);
  const [open, set] = useState(false);
  return (
    <details>
      <summary>Reviewed assessment · {skillSets[path][0]}</summary>
      <div className="stack">
        <small>
          Entry level · 20 minutes · 40 points for two numerical questions, 60
          for a human review of your work. Retake after 30 days. Results expire
          after 12 months. Only validated standards earn verified status.
        </small>
        {data.me?.demo ? (
          <button className="white" onClick={() => go("join")}>
            Create a personal account for review
          </button>
        ) : (
          <button
            className="black"
            disabled={
              next > Date.now() ||
              ["Pending", "Disputed"].includes(latest?.status)
            }
            onClick={() => set(true)}
          >
            {latest && ["Pending", "Disputed"].includes(latest.status)
              ? "Review pending"
              : next > Date.now()
                ? "Retake " + date(next)
                : "Start assessment"}
          </button>
        )}
        {list.map((c) => (
          <div className="inset stack" key={c.id}>
            <b>
              {c.status} · {date(c.taken)} · {c.version}
            </b>
            {c.score != null && (
              <>
                <b>
                  {c.score}/100{" "}
                  {c.prior != null ? "· Previously " + c.prior : ""}
                </b>
                <small>
                  Objective {c.objective}/40 · Human review{" "}
                  {c.rubric?.join(" + ")}/60 · Valid until{" "}
                  {date(+validUntil(c.reused?.taken ?? c.taken))}
                  {c.reused &&
                    " · Includes conversion evidence from " +
                      paths[c.reused.from]}
                </small>
                <p>{c.note}</p>
              </>
            )}
            {["Pending", "Disputed"].includes(c.status) && (
              <small>Platform review · Next update due {date(c.due)}</small>
            )}
            {c.score != null && !c.dispute && (
              <details>
                <summary>Dispute result</summary>
                <form
                  className="stack"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    void run("dispute", {
                      id: c.id,
                      note: new FormData(ev.currentTarget).get("note"),
                    });
                  }}
                >
                  <Note title="Identify the evidence to review" name="note" />
                  <button className="black" disabled={busy}>
                    Request moderation
                  </button>
                </form>
              </details>
            )}
            {active(c) && (
              <>
                <label className="agree">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={c.market}
                    onChange={(ev) =>
                      run("market", { id: c.id, share: ev.target.checked })
                    }
                  />{" "}
                  Include in private career comparisons
                </label>
                {c.market && c.count != null && (
                  <small>
                    {standing(c.rank!, c.count)} · Open Hire entry cohort
                  </small>
                )}
              </>
            )}
          </div>
        ))}
      </div>
      {open && (
        <Sheet close={() => set(false)}>
          <h2>{paths[path]}</h2>
          <small>
            {assessmentVersion(path)} · Use your own work. Leave out personal
            details.
          </small>
          <form
            className="stack"
            onSubmit={async (ev) => {
              ev.preventDefault();
              const f = new FormData(ev.currentTarget);
              if (
                await run("verifyWork", {
                  path,
                  answers: [Number(f.get("a")), Number(f.get("b"))],
                  reuse: reuse ? source?.id : undefined,
                  response: f.get("response"),
                })
              )
                set(false);
            }}
          >
            <Input title={prompts[0]} name="a" type="number" step="any" />
            {source && (
              <label className="agree">
                <input
                  type="checkbox"
                  checked={reuse}
                  onChange={(e) => chooseReuse(e.target.checked)}
                />
                Reuse my identical conversion task from {paths[source.path]}.
                This result will expire on {date(+validUntil(source.taken))}{" "}
                with that evidence.
              </label>
            )}
            {(!reuse || !source) && (
              <Input title={prompts[1]} name="b" type="number" step="any" />
            )}
            <small>
              Only identical verified tasks can carry over. This career requires
              its own work sample.
            </small>
            <Note
              title={prompts[2]}
              name="response"
              minLength={50}
              maxLength={4000}
            />
            <small>
              The moderator checks correctness, reasoning and validation. Each
              is worth 20 points.
            </small>
            <button className="black" disabled={busy}>
              Submit for review
            </button>
          </form>
        </Sheet>
      )}
    </details>
  );
}
export function Operations() {
  const { data, run, busy } = useApp(),
    ops = data.ops;
  if (!ops) return null;
  return (
    <details>
      <summary>Platform operations</summary>
      <div className="stack">
        <small>{ops.permissions.join(" · ")}</small>
        {ops.assessments.map((c) => (
          <form
            key={c.id}
            className="inset stack"
            onSubmit={(ev) => {
              ev.preventDefault();
              const f = new FormData(ev.currentTarget);
              void run("moderate", {
                id: c.id,
                note: f.get("note"),
                rubric: [0, 1, 2].map((i) => Number(f.get(String(i)))),
              });
            }}
          >
            <h3>
              {paths[c.path]} · {c.status}
            </h3>
            <small>
              {c.version} · Due {date(c.due)} · Objective {c.objective}/40
            </small>
            {challenges[c.path].map((s, i) => (
              <div key={s}>
                <b>
                  {c.path === 1 && i === 1 && c.version === "entry-v1"
                    ? "How many groups result from grouping A,A,B,C by letter?"
                    : s}
                </b>
                <p>{i === 2 ? c.response : c.answers[i]}</p>
              </div>
            ))}
            {c.dispute && (
              <p>
                Review request · {c.dispute} · Previous score {c.score}
              </p>
            )}
            {["Correctness", "Reasoning", "Validation"].map((s, i) => (
              <Input
                key={s}
                type="number"
                title={s + " out of 20"}
                min={0}
                max={20}
                name={String(i)}
                defaultValue={c.rubric?.[i]}
              />
            ))}
            <Note name="note" title="Evidence and rationale" />
            <button className="black" disabled={busy}>
              Publish review
            </button>
          </form>
        ))}
        {ops.teams.map((t) => (
          <div key={t.id} className="inset stack">
            <b>
              {t.company} · {t.id.slice(0, 8)}
            </b>
            {t.state.proof && (
              <form
                className="stack"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const f = new FormData(ev.currentTarget);
                  void run("verifyTeam", {
                    id: t.id,
                    approve: f.get("decision") === "approve",
                    reason: f.get("reason"),
                  });
                }}
              >
                <p>{t.state.proof}</p>
                <small>{t.state.verified ? "Verified" : "Unverified"}</small>
                <select required name="decision" defaultValue="">
                  <option value="" disabled>
                    Choose verification outcome
                  </option>
                  <option value="approve">Approve</option>
                  <option value="return">Return for changes</option>
                </select>
                <Note name="reason" title="Evidence checked and reason" />
                <button disabled={busy} className="white">
                  Record decision
                </button>
              </form>
            )}
            {t.state.requested && (
              <form
                className="stack"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const f = new FormData(ev.currentTarget);
                  void run("activate", {
                    id: t.id,
                    plan: t.state.requested,
                    until: new Date(
                      String(f.get("until")) + "T18:29:59Z",
                    ).toISOString(),
                    reason: f.get("reference"),
                  });
                }}
              >
                <b>{t.state.requested} · Manual billing</b>
                <Input
                  name="reference"
                  minLength={12}
                  title="Verified payment reference"
                />
                <Input type="date" title="Paid through (IST)" name="until" />
                <button className="white" disabled={!t.state.verified || busy}>
                  Record paid period
                </button>
              </form>
            )}
          </div>
        ))}
        {ops.permissions.includes("source") && <FeedForm />}
        {ops.failures.map((n) => (
          <button
            className="white"
            key={n.id}
            onClick={() => run("retry", { id: n.id })}
          >
            Retry · {n.kind}
          </button>
        ))}
      </div>
    </details>
  );
}
function FeedForm() {
  const { data, run, busy } = useApp(),
    [error, set] = useState("");
  return (
    <>
      <form
        className="stack"
        onSubmit={(ev) => {
          ev.preventDefault();
          const f = new FormData(ev.currentTarget);
          try {
            const items = JSON.parse(String(f.get("json")));
            set("");
            void run("import", {
              items,
              domain: f.get("domain"),
              source: f.get("source"),
              permission: f.get("permission"),
            });
          } catch {
            set("Use a JSON array of listings.");
          }
        }}
      >
        <b>{data.ops?.listingCount} source records</b>
        <Input title="Source" name="source" />
        <Input title="Authorized host" name="domain" />
        <Input
          title="Authorization reference"
          name="permission"
          minLength={12}
        />
        <Note title="Partner listings (JSON)" maxLength={500000} name="json" />
        <small>{error}</small>
        <button className="black" disabled={busy}>
          Validate and import
        </button>
      </form>
      <form
        className="stack"
        onSubmit={(ev) => {
          ev.preventDefault();
          void run("unlist", {
            source: new FormData(ev.currentTarget).get("source"),
          });
        }}
      >
        <Input title="Source to remove" name="source" />
        <button className="white">Remove source listings</button>
      </form>
    </>
  );
}
export function Partners({
  items,
  preview = false,
}: {
  items?: Listing[];
  preview?: boolean;
}) {
  const { data, run, go, open } = useApp();
  const [q, set] = useState("");
  const [criteria, change] = useState(allFilters);
  const [selected, select] = useState<Listing | null>(null);
  const [page, more] = useState(12);
  const native =
    items || preview ? [] : data.jobs.filter((j) => !j.closed && !j.sample);
  const available = [...native, ...(data.listings ?? [])];
  const filtered = items ?? available.filter((i) => matches(i, criteria, q));
  const counts = new Map<string, number>();
  const roles = filtered
    .map((i) => {
      const n = counts.get(i.company) ?? 0;
      counts.set(i.company, n + 1);
      return { i, n: "source" in i ? n : -1 };
    })
    .sort((a, b) => a.n - b.n)
    .map((row) => row.i);
  if (items && !items.length) return null;
  if (!available.length && !items) return null;
  const canTrack = data.me?.role === "candidate" && !data.me.demo;
  const track = (i: Listing) => {
    if (canTrack && !data.external?.some((r) => r.listing.id === i.id))
      void run("trackExternal", { id: i.id, status: "Opened" });
  };
  return (
    <section className="partnerFeed openings">
      {!items && !preview && (
        <>
          <input
            type="search"
            value={q}
            onChange={(e) => {
              set(e.target.value);
              more(12);
            }}
            aria-label="Search jobs"
            placeholder="Search by role, company, skill or city"
          />
          <JobFilters
            roles={available}
            value={criteria}
            onChange={(v) => {
              change(v);
              more(12);
            }}
            reset={() => {
              change(allFilters);
              set("");
              more(12);
            }}
          />
        </>
      )}
      <div className="boardHeading">
        <h3>
          {preview
            ? "Explore open jobs"
            : items
              ? "More openings"
              : "Open jobs"}{" "}
          <span>{roles.length}</span>
        </h3>
        {preview && <button onClick={() => go("jobs")}>View all jobs ↗</button>}
      </div>
      {!roles.length && <p>No roles match these filters.</p>}
      <div className="partnerGrid">
        {roles.slice(0, preview ? 3 : page).map((i, index) => {
          const external = "source" in i;
          const record =
            external && data.external?.find((r) => r.listing.id === i.id);
          const show = () => (external ? select(i) : open(i));
          const chips = [
            external ? i.jobType : i.intern ? "Internship" : "Full-time",
            i.mode,
            i.experience,
          ].filter((x) => x && x !== "Undisclosed");
          return (
            <article key={i.id} className={"vacancyCard hue" + (index % 6)}>
              <div className="cardPaper">
                <div className="companyLine">
                  <span className="initialMark">
                    {i.company.trim().slice(0, 2).toUpperCase()}
                  </span>
                  <b>{i.company}</b>
                  {!external && (
                    <span className="nativeRole">Open Hire direct</span>
                  )}
                </div>
                <h3>
                  <button className="roleLink" onClick={show}>
                    {i.title}
                  </button>
                </h3>
                <div className="cardChips">
                  {chips.map((v, k) => (
                    <span key={k}>{v}</span>
                  ))}
                </div>
              </div>
              <footer>
                <div>
                  <b>
                    {external ? i.pay || i.field || "Open position" : range(i)}
                  </b>
                  <small>{i.city}</small>
                </div>
                <button className="jobDetails" onClick={show}>
                  Details
                </button>
                {external && (
                  <a
                    href={i.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track(i)}
                  >
                    Apply ↗
                  </a>
                )}
              </footer>
              {record && (
                <button className="white" onClick={() => go("tracker")}>
                  {record.status} · Track
                </button>
              )}
            </article>
          );
        })}
      </div>
      {!preview && roles.length > page && (
        <button className="moreJobs" onClick={() => more(page + 12)}>
          Show more jobs ↓
        </button>
      )}
      {selected && (
        <Sheet close={() => select(null)}>
          <small>{selected.company}</small>
          <h2>{selected.title}</h2>
          <p>
            {selected.city} · {selected.mode}
          </p>
          <dl className="vacancyFacts">
            {Object.entries({
              Field: selected.field,
              "Job type": selected.jobType,
              Experience: selected.experience,
              Pay: selected.pay,
              Skills: selected.skills?.join(", "),
              Eligibility: selected.eligibility,
              Posted: selected.posted && date(selected.posted),
              "Last checked": date(selected.checked),
              "Apply by": selected.deadline
                ? date(selected.deadline)
                : selected.indexed
                  ? undefined
                  : date(selected.expires),
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v || "Undisclosed"}</dd>
              </div>
            ))}
          </dl>
          <p>Continue to the application form for {selected.company}.</p>
          <a
            className="portalApply"
            target="_blank"
            rel="noopener noreferrer"
            href={selected.url}
            onClick={() => {
              if (canTrack)
                void run("trackExternal", {
                  id: selected.id,
                  status: "Opened",
                });
              select(null);
            }}
          >
            Apply ↗
          </a>
        </Sheet>
      )}
    </section>
  );
}
export function ExternalTracker() {
  const { data, run, busy } = useApp();
  const records = data.external ?? [];
  const today = new Date().toLocaleDateString("sv-SE");
  if (!records.length) return null;
  return (
    <section className="partnerFeed">
      <h3>Tracked external roles · {records.length}</h3>
      <p>
        Only you can see these updates. External portals don’t send us hiring
        decisions.
      </p>
      <div className="partnerGrid">
        {records.map(({ listing: i, status, followUp, updated }) => {
          const change = (values: Record<string, string | boolean>) =>
            run("trackExternal", { id: i.id, ...values });
          const live = data.listings?.find((l) => l.id === i.id);
          return (
            <article key={i.id}>
              <small>Updated {date(updated)}</small>
              <h3>{i.title}</h3>
              <b>
                {i.company} · {i.city}
              </b>
              <label>
                Your status
                <select
                  disabled={busy}
                  value={status}
                  onChange={(e) =>
                    change({ status: e.target.value, manual: true })
                  }
                >
                  {externalStages.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {!["Offer", "Declined", "Withdrawn"].includes(status) && (
                <label>
                  {followUp && followUp <= today
                    ? "Follow-up due"
                    : "Follow-up date"}
                  <input
                    disabled={busy}
                    type="date"
                    value={followUp}
                    onChange={(e) => change({ followUp: e.target.value })}
                  />
                </label>
              )}
              <footer>
                {live ? (
                  <a href={live.url} target="_blank" rel="noopener noreferrer">
                    Apply ↗
                  </a>
                ) : (
                  <small>Listing unavailable</small>
                )}
                <button
                  className="white"
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Remove this role and its tracking history?",
                      )
                    )
                      void change({ remove: true });
                  }}
                >
                  Remove
                </button>
              </footer>
            </article>
          );
        })}
      </div>
    </section>
  );
}
export function AccountTools() {
  const { data, run, busy } = useApp(),
    me = data.me!,
    w = data.workspace || {};
  const [error, warn] = useState("");
  async function pay(tier: string) {
    try {
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json", "x-open-hire": "web" },
        body: JSON.stringify({ plan: tier }),
      });
      const res = await r.json();
      if (!r.ok) throw Error(res.message);
      const url = new URL(res.url);
      if (
        url.protocol === "https:" &&
        ["checkout.stripe.com", "billing.stripe.com"].includes(url.hostname)
      )
        location.assign(url.href);
    } catch {
      warn("Check verification and billing configuration.");
    }
  }
  return (
    <>
      {me.role === "employer" ? (
        <>
          <div className="inset stack">
            <b>Hiring activity</b>
            <small>
              {data.jobs.filter((j) => !j.closed).length} active roles ·{" "}
              {data.entries.length} applications ·{" "}
              {data.entries.filter((e) => e.responded).length} decisions ·{" "}
              {data.entries.filter((e) => e.status === "Shortlisted").length}{" "}
              shortlisted
            </small>
            <small>
              {
                data.entries.filter(
                  (e) => e.stages?.at(-1)?.outcome === "Offer",
                ).length
              }{" "}
              offers ·{" "}
              {data.entries.filter((e) => e.review && !e.answer).length} open
              reviews
            </small>
          </div>
          {!me.demo && (
            <>
              <details>
                <summary>
                  {w.verified ? "Organization verified" : "Verify organization"}
                </summary>
                <form
                  className="stack"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    void run("verification", {
                      proof: new FormData(ev.currentTarget).get("proof"),
                    });
                  }}
                >
                  <p>
                    {w.reason ||
                      (w.proof
                        ? "Review requested"
                        : "Provide an official company page showing your affiliation.")}
                  </p>
                  <Input
                    type="url"
                    name="proof"
                    title="Company evidence URL"
                    defaultValue={w.proof}
                    maxLength={400}
                  />
                  <button className="white" disabled={busy}>
                    Request review
                  </button>
                </form>
              </details>
              <details>
                <summary>
                  Subscription ·{" "}
                  {w.plan && Date.parse(w.until!) > Date.now()
                    ? w.plan
                    : "Trial or restricted"}
                </summary>
                <div className="stack">
                  <small>
                    {data.billing
                      ? "Confirm prices and terms at checkout."
                      : "No online billing configured. Requests require manual payment confirmation. No charge is made here."}
                  </small>
                  {Object.entries(tiers).map(([tier, limit]) => (
                    <button
                      key={tier}
                      className="white"
                      disabled={busy}
                      onClick={() =>
                        data.billing
                          ? pay(tier)
                          : run("subscribe", { plan: tier })
                      }
                    >
                      {tier} · {limit} active roles
                    </button>
                  ))}
                  {w.requested && <small>{w.requested} requested</small>}
                  {error}
                </div>
              </details>
            </>
          )}
        </>
      ) : (
        !me.demo && (
          <>
            <form
              className="stack"
              onSubmit={(ev) => {
                ev.preventDefault();
                void run("stipend", {
                  minimum: Number(
                    new FormData(ev.currentTarget).get("minimum"),
                  ),
                });
              }}
            >
              <Input
                type="number"
                name="minimum"
                min={0}
                max={1000}
                step="0.01"
                defaultValue={w.stipend || 0}
                title="Private minimum stipend (₹k per month, 0 to skip)"
              />
              <button className="white">Save stipend preference</button>
            </form>
            <details>
              <summary>
                Original résumé · {data.documentName || "Optional"}
              </summary>
              <div className="stack">
                <small>
                  This uploads a separate PDF to the local database. Select it
                  per application. Only shortlisted employers on those
                  applications get access. Removing it revokes all original
                  downloads.
                </small>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={async (ev) => {
                    const f = ev.target.files?.[0];
                    if (!f) return;
                    if (f.size > 5242880) {
                      warn("Maximum size 5 MB.");
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () =>
                      run("document", {
                        content: String(reader.result).split(",")[1],
                      });
                    reader.readAsDataURL(f);
                  }}
                />
                {error}
                {data.documentName && (
                  <button
                    className="white"
                    onClick={() => run("clearDocument")}
                  >
                    Remove all originals
                  </button>
                )}
              </div>
            </details>
          </>
        )
      )}
      {!me.demo && data.mailReady && !w.emailVerified && (
        <details>
          <summary>Confirm email for reminders</summary>
          <button
            type="button"
            disabled={busy}
            onClick={() => run("confirmMail", {})}
          >
            Send confirmation code
          </button>
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              void run("confirmMail", {
                code: new FormData(ev.currentTarget).get("code"),
              });
            }}
          >
            <label>
              Code from your email
              <input name="code" required autoComplete="one-time-code" />
            </label>
            <button disabled={busy}>Confirm email</button>
          </form>
        </details>
      )}
      {!me.demo && w.emailVerified && (
        <label className="agree">
          <input
            type="checkbox"
            checked={!!w.emailAlerts}
            onChange={(ev) => run("alerts", { enabled: ev.target.checked })}
          />
          Email me generic reminders when email delivery is enabled
        </label>
      )}
      <Operations />
      {!me.demo && <small>Account ID · {me.id}</small>}
    </>
  );
}
export function Evidence({ entry: e, job: j }: { entry: Entry; job: Job }) {
  const { data, run, busy } = useApp(),
    candidate = data.me?.role === "candidate";
  const credential = data.credentials?.find(
    (c) =>
      c.path === j.path &&
      active(c) &&
      (!e.credential || c.score! > (e.scores[0] ?? -1)),
  );
  return (
    <>
      {e.credentialState && <small>Passport · {e.credentialState}</small>}
      {e.sharedRank && <small>Shared career rank · {e.sharedRank}</small>}
      {e.hasDocument && (
        <a href={"/api/document/" + e.id} download>
          Download submitted original
        </a>
      )}
      {e.explanations?.map((s, i) => (
        <p key={i} className="bubble">
          {s}
        </p>
      ))}
      {e.changes?.map((v, i) => (
        <small key={i}>
          {date(v.at)} · {v.reason} · {v.before[0] ?? "Pending"} → {v.after[0]}
        </small>
      ))}
      {e.offerReply && <b>Offer response · {e.offerReply}</b>}
      {candidate && !e.withdrawn && (
        <>
          {credential && (
            <button
              className="white"
              onClick={() =>
                run("improve", { id: e.id, credential: credential.id })
              }
            >
              Share updated result · {credential.score}/100
            </button>
          )}
          {e.credential && (
            <button
              className="white"
              onClick={() =>
                run("shareRank", { id: e.id, share: !e.sharedRank })
              }
            >
              {e.sharedRank
                ? "Stop sharing career rank"
                : "Share career rank with this employer"}
            </button>
          )}
          {!e.offerReply && e.stages?.at(-1)?.outcome === "Offer" && (
            <div className="pair">
              {["Interested", "Declined"].map((reply) => (
                <button
                  key={reply}
                  className="white"
                  onClick={() => run("offerReply", { id: e.id, reply })}
                >
                  {reply}
                </button>
              ))}
            </div>
          )}
          {!e.offerReply && (
            <details>
              <summary>Application options</summary>
              <small>
                Withdrawal is final for this opening. Existing review requests
                stay open.
              </small>
              <button
                disabled={busy}
                className="white"
                onClick={() => run("withdraw", { id: e.id })}
              >
                Confirm withdrawal
              </button>
            </details>
          )}
        </>
      )}
    </>
  );
}
