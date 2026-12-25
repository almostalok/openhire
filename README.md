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

