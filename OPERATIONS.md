# Open Hire operations and release checks

## Run a local hiring exercise

Follow [README](README.md) to build and start the app. Use two browser profiles for the applicant and employer. Demo accounts share fictional data. Personal accounts are required for document storage, operator access, assessment moderation and subscriptions.

1. Create an employer account. Publish a job with the compensation breakdown and a rubric. Pause and reopen intake. Check that a stale application preview is rejected after changing weights.
2. Create a candidate account. Import a fictional résumé, check the extracted project and approve the anonymous profile. Storing an original PDF is a separate choice, as is sharing it on each application. Clear documents to revoke future downloads. Copies already downloaded cannot be revoked.
3. Try private coaching and interview practice. Submit a work sample in the Passport. Each path has two automated items worth 40 points together and three human rubric scores worth up to 20 each. The moderator reviews work and disputes. Only enabled, verified standards can be used as credentials. Retakes open after 30 days. Expiry is 12 calendar months and leaves existing application snapshots intact.
4. Apply and check that name, email, exact pay expectations and original files are absent during blind review. An employer can compare up to five profiles, request draft feedback, and give an explained decision. A qualifying rank requires at least ten comparable records. Passing over a higher-ranked eligible applicant requires individual feedback at shortlist or offer.
5. After shortlisting, schedule an interview, request a new time, confirm and export the calendar file. Complete an assignment, give feedback, dispute that round and respond. Screening has a seven-day deadline. Completed rounds and factual reviews have five days. Check the employer queue, hiring metrics, in-app notices and public rolling 90-day record.
6. Verify trial expiry with a disposable database. An employer should still be able to resolve interviews and reviews. New intake requires current access. The initial proposed active role limits are 3, 10 and 30 for Starter, Growth and Scale respectively. No currency prices are hard-coded.

## Operator setup

Use environment variables on the API process and restart after changes. Keep provider secrets outside the repository. Create separate personal operator accounts. Copy account IDs from Profile and supply comma-separated IDs for only the relevant duties. Demo users cannot be operators.

| Variable | Scope |
| --- | --- |
| OH_ASSESSMENT_IDS | Grade other candidates’ samples and resolve disputes |
| OH_VERIFICATION_IDS | Check an employer’s submitted proof and document a decision |
| OH_BILLING_IDS | Confirm independently reconciled payment references and set expiry |
| OH_SOURCE_IDS | Import authorized listing batches and remove sources |
| OH_SUPPORT_IDS | Retry failed notifications |
| OH_REQUIRE_VERIFICATION | Set to 1 to require organization approval for new postings |
| OH_DEMO | Set to 0 to suppress sample accounts and sample-result sharing |
| OH_VALIDATED_PATHS | Leave unset until calibration. Only enable independently validated paths by index, starting at 0 for development, then analytics, business analysis, marketing and sales. Analytics uses entry-v2 and the others use entry-v1 |

## Services

- Set DATABASE_URL for dedicated PostgreSQL. The API creates missing tables on startup. The embedded worker checks deadlines every minute. For a separate PostgreSQL worker, set OH_WORKER=external in the API and run `pnpm.cmd worker` against the same database. Use one scheduler. Local PGlite requires one API process and its embedded worker.
- Email delivery needs OH_SMTP_URL and OH_MAIL_FROM. Users request a single-use code, confirm it within ten minutes and enable reminders. Mail carries a generic alert. Review delivery failures in the support queue. Without SMTP use in-app notices.
- Configure Stripe test mode with STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, OH_PUBLIC_URL, OH_PRICE_STARTER, OH_PRICE_GROWTH and OH_PRICE_SCALE. Route signed customer.subscription events to /api/billingEvent. Exercise renewal, cancellation, repeated delivery and a failed payment before enabling live billing. Manual activation requires a verified organization, matching requested plan, unique payment reference and future expiry.
- Set OH_AUTHORIZED_FEEDS to a JSON array of objects with source, url, domain and permission. The permission field records the license reference. Obtain authorization separately. Each HTTPS endpoint returns a JSON array of up to 500 items with company, title, city, mode, url and expires (UTC ISO date), plus optional pay and eligibility. Links must use the configured domain. Refresh runs every six hours. Listings expire at the supplied time or after seven days without refresh. Remove revoked sources from configuration and unlist them. External applications leave Open Hire and have no platform ranking or feedback guarantee.
- Set OH_AI=off for fully local checks. See [README](README.md) for optional model setup. AI drafts never submit a hiring decision. The PWA provides an offline fallback. Submissions require connectivity.

## Release gates

Run `pnpm.cmd check`, `pnpm.cmd test` and `pnpm.cmd build`. Tests use synthetic in-memory data. Exercise the [release register](../Open%20Hire%20-%20Delivery%20Roadmap.md) on physical devices and staging separately.

Before a public pilot, validate the five assessment banks and review capacity, review identity redaction and document retention, verify source permissions, and reconcile billing and email delivery in provider sandboxes. The current credential unit is a career-specific assessment. Analytics and marketing share one identical conversion task. Candidates may opt to reuse that verified answer. The destination needs a fresh work sample and review, and expires when the older evidence expires. Other cross-career transfers remain disabled. The current application uses one employer login per workspace. There is no external calendar sync.

Deploy behind HTTPS with provider credentials managed separately. Validate account recovery, rate limits, privacy procedures, accessibility, load and rollback. Test a PostgreSQL custom-format backup with pg_dump and restore with pg_restore into a disposable empty database. Compare application, document and decision event counts and replay an appeal before approving recovery. No real deployment, partner inventory, assessment validation or recovery drill is implied by local test results.

## Public mode

Use OH_PUBLIC_DEPLOYMENT=1 behind a local HTTPS reverse proxy that overwrites forwarded client addresses. It enables secure cookies and refuses to start without DATABASE_URL, OH_PUBLIC_URL starting with https, OH_DEMO=0 and OH_REQUIRE_VERIFICATION=1. The API listens on loopback. Monitor GET /health/ready for database availability. Login, registration and confirmation each allow 20 requests per client IP per minute. Review limits for shared networks before rollout.

## Staging and promotion

1. Install Node 24 and the pnpm version pinned in package.json. Run `pnpm install --frozen-lockfile` and `pnpm release`. Use a disposable local PostgreSQL cluster with permission to create databases. Set OH_TEST_PG_ADMIN to its loopback /postgres URL without query parameters. Run `pnpm test:pg`. It creates and removes a random database, runs the platform suite, starts the compiled API with synthetic settings and runs 120 anonymous state reads at concurrency eight. This checks the API over loopback without TLS or real mail delivery.
2. With matching PostgreSQL client utilities on PATH, set OH_RESTORE_DRILL=1 for the same command. It restores a synthetic archive into a second temporary database, compares the retained private PDF byte for byte, checks counts and confirms an answered appeal survived. The release workflow runs this drill, builds the container and checks readiness. Require a successful run for the release revision. Separately test the managed database backup and replay a complete appeal in isolated staging with outbound notifications disabled.
3. Build on Linux with `docker build -t openhire:staging .`. Use a dedicated Linux host with Caddy installed on the host. Copy .env.example to a private file outside the repository at /etc/openhire/staging.env with mode 600. Fill in a dedicated PostgreSQL URL, SMTP URL, verified sender and exact HTTPS origin without a trailing slash. Use separate staging and production credentials. Keep AI off and leave billing, external feeds and credential issuance disabled until individually tested. Set OH_DOMAIN in the Caddy service environment to the matching hostname and use deploy/Caddyfile. Point DNS at the host.
4. Start one instance using `docker run -d --name openhire --restart unless-stopped --network host --env-file /etc/openhire/staging.env openhire:staging`. Host networking lets host Caddy reach the loopback listener. Run the built-in scheduler on this single instance. Check HTTPS readiness, then exercise the two-profile flow above. In public mode, confirm email in Profile before publishing, applying, storing a document or starting checkout. Test password reset using a delivered email and verify old sessions are signed out. The API and worker both require valid public settings including OH_SMTP_URL and OH_MAIL_FROM.
5. Monitor readiness, API failures, notification retries, recovery delivery failures and database pool errors. Assign an operator to test alert delivery and handle appeals. Record release image digest, previous digest, database recovery point and acceptance results. Use a separate production database and promote the tested image by digest only after the release gates pass.
6. On failure, pause new traffic at the proxy. Stop the failed container and keep it for diagnostics. Start the previous image under a different container name with the same environment only if the schema is compatible. Otherwise restore into a separate database and reconcile intervening writes before switching. Verify readiness, login and an application timeline before reopening traffic.

## Interactive local staging

After building, set OH_TEST_PG_ADMIN as above and run `node scripts/test-pg.mjs --preview`. This keeps the synthetic database and API available on http://127.0.0.1:3410 for eight hours or until Ctrl+C. The loopback adapter checks the local Host and write origin. Keep this preview local and use only fictional data. It has a simulated mailbox, disabled AI and no external payments.

Use separate browser profiles for journey@example.org (candidate) and studio@example.org (employer). Both test accounts use the fixture password `only for these tests`. The reporting analyst role has progressed through an assignment and interview to an offer. Check Applications and Applicants to compare both sides.

To include browser checks, run `pnpm exec playwright-core install --only-shell chromium` and set OH_BROWSER_CHECKS=1 before starting the test command. The API suite exercises 100 sequential journey checks. Chromium then signs into each role and navigates its workspace at 1440 and 390 pixels. Requests for the test origin are intercepted locally. Browser tests do not validate live DNS, TLS, email delivery, external providers or physical devices.

GitHub Actions creates an ephemeral environment on the runner. The main branch uses the staging environment. A green run does not create a permanent preview URL.

## Production preflight

Keep the host restricted to operators while preparing the first release. Use a separate database without demo or staging records. Create and confirm the organization reviewer account through the app. Set OH_VERIFICATION_IDS to its member UUID and recreate the container with the updated private environment file. Appoint assessment reviewers and validate each career assessment before enabling credential issuance.

Run `docker exec openhire node dist/api/preflight.js` from the host. The container checks production flags, the reviewer account, SMTP connectivity and the configured HTTPS readiness endpoint. Permit the host itself through the staging access restriction for that endpoint. A failure exits nonzero. The check does not send email. Confirm actual delivery and recovery with an operator-owned inbox, then verify that prior sessions are revoked. Keep traffic restricted if any check fails.

The GitHub staging run tests a disposable PostgreSQL backup. Schedule and rehearse restoration with the actual production provider independently, including application attachments and access revocation. Record the restore time and the last recovered transaction. Only then open intake for approved organizations.

## Free invitation pilot

Use the repository render.yaml blueprint with an empty Neon Free PostgreSQL database and a Brevo Free account. The single Docker service runs in Singapore. Use only free workspaces without paid add-ons or overage billing. Stop if a provider requires a paid plan. Leave the external AI, Stripe, custom domains and additional workers disabled.

1. Set DATABASE_URL to the Neon pooled URL including TLS options. Keep it in the Render secret settings.
2. Set OH_BREVO_KEY to a dedicated Brevo API key and OH_MAIL_FROM to the verified sender email without a display name. Use synthetic test data until sender approval and email delivery have been checked.
3. Set OH_PILOT_EMAILS to a comma-separated list of operator and tester emails. This restricts new registrations only. Anonymous job discovery remains public. Removing an email does not revoke an existing account. The list is not proof of ownership. Confirm each account by email before granting any review privileges.
4. Deploy a passing main revision manually. Render supplies the HTTPS origin. Verify /health/live and /health/ready separately. The first checks process availability and the second checks PostgreSQL. Sign up and confirm the operator, then configure OH_VERIFICATION_IDS with the confirmed member UUID from the database. Run the production checks above from a trusted operator machine with the same environment, NODE_ENV=production, OH_PUBLIC_DEPLOYMENT=1, OH_REQUIRE_VERIFICATION=1, OH_DEMO=0 and OH_PUBLIC_URL set to the assigned origin. Use node dist/api/preflight.js after building.
5. Test confirmation, recovery and both journeys using authorized synthetic accounts. Review quota usage and backup recovery before adding testers. The in-process scheduler checks every 15 minutes while awake and on restart. Sleeping services delay reminders. Keep original PDF uploads optional and monitor database size. No availability guarantee or automatic upgrade is configured by the app.

## External job preview

Set OH_JOB_INDEX=1 on the process running scheduled jobs and open /?view=jobs. The initial results populate progressively. Refresh the page to see new records. The scheduler runs on startup and approximately every six hours while awake. Use only sources whose terms permit your intended use. Keep public distribution disabled until permissions are confirmed.

Astra indexing checks a bounded sample of up to 24 public sitemap links per pass. It reads JobPosting facts and application availability. Cards age out within 24 hours without a successful recheck. A missing deadline stays undisclosed. Unstop denies the automated job detail request. The sitemap check therefore restricts Unstop cards to previously reviewed URLs still present in the index. Published deadlines and the seven-day freshness limit apply. Automatic discovery of new Unstop jobs requires an authorized feed via OH_AUTHORIZED_FEEDS. No scraped descriptions or user credentials are stored.

The tracker is private to the signed-in candidate. Apply opens the source and records Opened. Applied and later stages are self-reported. No partner callback is assumed.
