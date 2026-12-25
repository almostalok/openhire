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

