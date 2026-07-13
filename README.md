# TriageLens

TriageLens is a local-first issue triage dashboard for reviewing GitHub webhook intake, AI-assisted draft recommendations, eval health, and provider settings before any external action is taken.

Version 0.2.0 adds the Local Review Ledger, which persists reviewer identity, editable draft recommendations, review-gate decisions, approval and rejection decisions, and an audit trail in the browser across dashboard, queue, and issue views. The demo remains intentionally mocked and provides a reset control for returning to the seed data.

The current slice proves the app shell, dashboard, queue, issue detail, local review workflow, evals, settings, webhook verification boundary, provider-draft boundary, and database shape without requiring live GitHub or provider credentials.

## Safety Model

- No automatic GitHub action.
- All review decisions remain local to the current browser.
- AI/provider output is draft-only.
- Approval, rejection, and reopening are explicit human actions with a recorded reason.
- Required review gates must be clear before a draft can be approved locally.
- Audit trail entries record the actor, timestamp, state change, and reason.
- Webhook signatures are required for trusted production intake.
- Local development can accept a demo webhook without a secret, but production returns an error if `GITHUB_WEBHOOK_SECRET` is missing.

Browser storage is versioned under `triagelens.review-workspace.v1`. Use **Reset demo data** in Settings to remove local review changes and restore the bundled seed state.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Checks

```bash
npm run typecheck
npm run lint
npm run smoke
npm run build
```

`npm run smoke` starts a local Next dev server on `127.0.0.1:3210` and verifies
the mocked app routes plus the provider/webhook safety boundaries.

## Routes

- `/` dashboard overview
- `/queue` issue queue
- `/issues/issue-1842` issue detail, editable local draft, review gates, audit trail, and decision flow
- `/evals` eval run health
- `/settings` reviewer profile, demo-data reset, provider status, and webhook safety settings

## API Boundaries

- `POST /api/webhooks/github` verifies `x-hub-signature-256` when `GITHUB_WEBHOOK_SECRET` is configured. It never writes back to GitHub.
- `POST /api/provider/draft` requires a known issue ID and `provider: "mock"`. It returns a mock recommendation draft, approval-gate summary, and explicit approval blockers while marking the draft as approval-required. Missing issue IDs, unknown issues, malformed payloads, and non-mock providers fail closed with no automatic action.

## Database

The Supabase migration in `supabase/migrations` defines the first Postgres shape, including pgvector-ready issue embeddings, RLS enabled on application tables, and audit-event storage for approval boundaries.
