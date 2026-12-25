# Open Hire

Open Hire is a local Advanced MVP for evaluation with fictional data. [Operations and release checks](OPERATIONS.md) covers the implemented flows, configuration, operator permissions and remaining public launch work. AI, partner imports, email and billing are optional integrations.

## Try it

Use Node 24 and pnpm with the lockfile. From the open-hire directory run the following commands.

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd build
pnpm.cmd start
```

Open [the local app](http://127.0.0.1:3210/). The same port serves the exported Next.js frontend and the NestJS API. Stop the process with Ctrl+C before starting another copy. If the preview is running in the background, stop only the matching Open Hire node process before restarting. Only one process can open the local data directory.

| Screen | How to try it |
| --- | --- |
| [Candidate onboarding](http://127.0.0.1:3210/?start=candidate) | Pick a career, skills and work preferences, describe a project, then approve the anonymous profile and create a local login. |
| [Employer onboarding](http://127.0.0.1:3210/?start=employer) | Add a public hiring lead and company, create a workspace, then publish a role with its pay, benefits, terms and evaluation weights. |
| [Discovery](http://127.0.0.1:3210/?demo=candidate) | Compare job cards in the grid or switch to Swipe view and use the arrows. Open the first role, review the pay and apply to Prism. |
| [Employer review](http://127.0.0.1:3210/?demo=employer) | Select Prism. Pending actions come first in deadline order. Filter by status, skills and budget, inspect the evidence and give an explained decision. |
| [Candidate applications](http://127.0.0.1:3210/?demo=candidate&view=tracker) | See the response deadline, your standing where available, feedback and the factual review form. The seeded Lumen shortlist also has a chat. |
| [Skills Passport](http://127.0.0.1:3210/?demo=candidate&view=passport) | Compare the sample development result with the demo cohort. Try a private practice check or submit a sample result in another career path. |

The demo links switch the current browser's session. Demo accounts are shared and persist between runs. They use invented names, roles, assessment scores and generated portraits. Anyone with access to this preview can open both demo accounts. Never enter confidential data. Regular accounts cannot submit to fictional roles, and the demo accounts cannot review applications for jobs created by regular accounts.

For a separate end-to-end test, create a local employer and candidate in two separate browser profiles. Publish a role first. Apply as the candidate and refresh the employer dashboard. The employer sees budget compatibility and the submitted project without structured identity fields. Identity unlocks on shortlist. Use Refresh to check for messages, feedback and review requests. Contact details can still be disclosed through free text, so check the preview.

## Coaching and résumé import

Open the [Coach demo](http://127.0.0.1:3210/?demo=candidate&view=coach). The Coach tab replaces the bottom Profile tab. To access Profile, use your name in the header. Start with a suggested prompt, then open Mock interview to answer three questions. The five paths use different exercises. Leaving the page discards chat and answers. Personal accounts retain a completion timestamp and path for each finished mock, and show progress over the most recent 50 sessions. The shared demo keeps that count in memory. Practice does not affect hiring scores.

Use **Import a résumé** in [candidate onboarding](http://127.0.0.1:3210/?start=candidate) or Edit profile. Try the fictional résumé or choose a PDF with selectable text (up to 12 pages), DOCX, TXT (5 MB maximum) or pasted text (60,000 characters). Scan-only files need pasted text. The browser extracts text locally. Select skills and excerpts, edit the anonymous draft and approve it. No original file or unselected text is saved. Pattern matching can miss names, schools, split lines and unsupported claims. Review all content manually. Advanced layouts, OCR and original-file storage are outside this implementation.

Local guidance uses rules and saved candidate records. To enable the optional Gemini control, provide GEMINI_API_KEY to the NestJS server process through the environment. OH_AI=off disables the integration. OH_GEMINI_MODEL overrides the default gemini-3.5-flash-lite. The browser never receives the key. The API uses Google's [generateContent interface](https://ai.google.dev/api/generate-content). For a local-only deployment, leave the key unset or disable the integration. Provider charges and terms may apply.

- Cloud chat requires opt-in on the Coach screen. It sends the user's text, up to three earlier cloud questions, career, recognized skills, project indicators and a sample score. It does not automatically send name, email, exact pay, raw project, employer feedback or résumé. Keep identifying details out of prompts. Score and screening feedback questions use the local record.
- For signed-in candidates, the résumé review offers a separate action to send the listed project excerpts and career path to Gemini. Inspect each line first. Only valid indices into the supplied excerpts can populate the suggestion. New accounts can use this feature after joining through Edit profile. Manual selection works without AI.
- If the provider fails, the app labels the local fallback or leaves selections manual. The test suite uses a mock provider and synthetic documents. A real provider call is not part of the test suite.

## Try the review and interview flow

1. Open the candidate demo and review the Prism role. The details include 90-day employer history. The application preview has an optional checkbox to share the Passport result. The server defaults to withholding it.
2. Open the employer demo, choose Prism and select an application. Send a screening update and decide with written feedback. To try a factual correction, request a review from the candidate tracker, then use Appeals in the employer view. Corrections preserve the original scores and do not rewrite the candidate’s career result.
3. Use Edit criteria to change two weights, keeping a total of 100. Enter a public explanation. Affected applicants see the change in their tracker and the bell menu after refreshing. Previously opened submissions must use the latest revision. Demo changes persist across sessions.
4. For an existing shortlist, choose Lumen’s Software Engineer Intern role in the employer demo and open Candidate 200. Invite them to an interview in IST or send a written assignment. Switch to the candidate demo to confirm or suggest another time, or submit the work. A confirmed interview can be marked complete after its scheduled start. The five-day clock starts on completion or submission. Stage feedback can advance the applicant to another round or record an offer or decline. There is no external calendar or offer delivery.
5. Open the bell for updates sorted by urgency. It fetches current information on open. Delivery is in-app only. Cases in the next 24 hours or overdue are highlighted. A written screening update counts for communication, while resolving the stage with feedback also counts for decisions. Only cases due in the last 90 days are measured. Both measures withhold percentages below 20 cases.

## Engineering notes

The Discover tab includes My activity with a progress shortcut for deadlines, private standing, conversations and bookmarks. The landing page, candidate setup and dashboard share a lazy-loaded Three.js scene with a reduced-motion fallback. Career, work mode and job type preferences affect discovery order only. They are excluded from application snapshots. Existing profiles without preferences use the career with the most matching skills. Live roles appear before samples and unapplied roles before applications within each group.

- `pnpm.cmd dev` starts Next.js on 3210 with the API on 3211. Restart after API edits. Avoid running dev and start together.
- `pnpm.cmd check` checks TypeScript. `pnpm.cmd test` compiles the API and runs scoring and HTTP tests against a disposable in-memory database on 3387.
- Next.js exports the responsive interface from `app`. The application manifest supports standalone display. The app requires a network connection to the local server. There is no offline submission queue.
- NestJS in `api` uses the PostgreSQL schema in `db.ts`. PGlite persists data in `.data/pg` by default. To use a separate PostgreSQL service, set `DATABASE_URL` to a dedicated empty database before starting. Set `OH_DEMO=0` to suppress seeded roles and demo login. The normal test suite always uses a separate in-memory instance.
- `shared/catalog.ts` defines career paths, sample questions and scoring. Weighted scores use only observed skills. Coverage shows the assessed share of the rubric. Application standing compares the same job and coverage, with tied scores sharing rank. Unavailable evidence stays pending. The personal career comparison uses the best current check per path. The demo population is separate.
- Sample checks can be repeated after 30 days and expire after 12 months. Applications keep their submitted score. Questions and practice answers are public examples. These checks cannot be used as trusted credentials.
- Employer review accepts an optional manual score for the second and third skills and requires written reasoning. Initial feedback is due in seven calendar days. A factual review request opens a five-day response window. This implementation records explanations and messages. The employer can uphold the original decision or revise reviewer-owned scores and promote a declined applicant to the shortlist. The original review and the correction remain visible.

## Design and remaining work

The [public Tal guide](https://tal.club/how-it-works) and [published mobile screens](https://apps.apple.com/in/app/tal-tech-startup-hiring/id6785855481) informed the short introduction, project-first profile, recruiter portraits, stacked role cards, mobile actions and conversation view. The local onboarding and review flows are Open Hire designs. No authenticated Tal session was accessed.

Personal accounts support reviewed work, private documents, application-specific sharing and corrections. Employers have a verification queue, hiring metrics, comparison and feedback assistance, intake controls, subscription requests and optional hosted checkout. Expired access blocks new intake while existing cases remain actionable. Confirmed interviews support calendar file export. Live provider delivery and public launch readiness still require verification.

See the [technical blueprint](../Open%20Hire%20-%20Technical%20Blueprint.md) and [delivery roadmap](../Open%20Hire%20-%20Delivery%20Roadmap.md) for the full plan.
