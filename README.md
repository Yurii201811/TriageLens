# TriageLens

[![CI](https://github.com/Yurii201811/TriageLens/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/Yurii201811/TriageLens/actions/workflows/ci.yml)

TriageLens is a local-first dashboard for reviewing GitHub issues. Maintainers can inspect evidence, edit a suggested reply, clear review gates, and record a decision. The demo includes four issues and a mock provider. **No review action writes to GitHub**, including approval.

## Run locally

Use Node.js 22 and npm. No accounts, database, or API keys are needed.

```bash
npm ci
npm run dev
```

Open [the dashboard](http://localhost:3000). To try a complete review, open **Needs review**, choose issue **#1841**, and add your reviewer name. Review the evidence, update **Evidence completeness** with a note, then edit and save a reply with a reason. Passing all required gates enables local approval. Confirm an approval or rejection and inspect the audit trail. Reopen the review to make further changes.

## Working through the queue

- Dashboard counts open the corresponding queue view. Blocked counts include only open issues with a blocked required gate. Approved and rejected issues remain available in their own views.
- Priority order puts open issues first, then sorts by severity and risk. Ties keep intake order. The dashboard advances as reviews finish. **Next open** stays within the current results.
- Combine an owner, a view, and a sort order. For example, [open API reviews](http://localhost:3000/queue?view=open&owner=API&sort=gates) shows open API issues with the most outstanding gates first.
- Search across issue details, evidence, drafts, and review notes. Use `#1841` for an exact issue number. A search such as `cache sandbox` requires both words and can match different fields.
- **Back to queue** preserves the view, owner, and sort order. Search text stays in memory in the current tab and clears on reload. Links omit search text.

## Local review data

The Local Review Ledger uses `triagelens.review-workspace.v1` in browser storage for this origin. It includes the reviewer name, saved replies, gate states, decisions, and audit entries. Each decision records an actor, time, state change, and rationale. The reviewer name is self-reported.

- Save or discard draft edits before deciding. The app asks before replacing a saved edit with a different mock reply. Terminal decisions lock the draft and gates until an explicit reopen.
- Tabs share the saved ledger. If another tab changes an open confirmation, check the updated review before deciding again. This demo has no server-side synchronization or transactional multi-user locking.
- A storage warning means new work is temporary. Use **Settings → Download ledger** before closing the tab. The JSON file includes reviewer names and notes, so handle it as private data. It contains the current in-memory ledger and excludes unsaved editor text. There is no import feature.
- TriageLens preserves unreadable or incompatible stored data. **Settings → Reset demo data** asks for confirmation before clearing the local ledger and restoring the examples. An export of the current view cannot recover unreadable data.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run smoke
npm run build
npx playwright install --only-shell chromium
npm run test:e2e
```

Unit tests run without a browser. The smoke script starts temporary development servers on ports 3210 and 3211 for page and API checks. Stop a running development server first. Set `TRIAGELENS_SMOKE_PORT` to use a different starting port. Browser tests start the production build on port 3212 and exercise real controls, including phone layout and two-tab review conflicts. Run the build again after changing the app.

CI runs these checks on pull requests and pushes to `master` and `main`. Production pages render per request so the browser can run the framework scripts under a per-request Content Security Policy.

## Routes and integration boundaries

| Route | Purpose |
| --- | --- |
| `/` | Queue counts, priority issue, and review progress |
| `/queue` | Search, filter, and sort the local issues |
| `/issues/issue-1842` | Review a seeded issue with all required gates passed |
| `/evals` | Inspect sample eval results |
| `/settings` | Configure the reviewer, export or reset local data, and inspect provider status |

`POST /api/provider/draft` accepts a known issue ID and `provider: "mock"`. It returns a draft, required-gate summary, and blockers from the bundled example. The browser keeps its own review decisions. The API rejects malformed requests, unknown issues, and external providers.

`POST /api/webhooks/github` checks the GitHub signature when a webhook secret is configured. Development accepts unsigned demo intake without a secret. Production requires the secret. This endpoint acknowledges intake only. It does not populate the browser queue or write back to GitHub.

The [initial Supabase migration](supabase/migrations/20260601090000_initial_triage_lens.sql) defines a possible Postgres data model with issue embeddings, row-level security, and audit events. The local demo runs independently of Supabase.
