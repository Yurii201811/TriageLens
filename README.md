# TriageLens

TriageLens is a local-first issue triage dashboard for reviewing GitHub webhook intake, AI-assisted draft recommendations, eval health, and provider settings before any external action is taken.

The current slice is intentionally mocked. It proves the app shell, dashboard, queue, issue detail, review gates, local audit trail, evals, settings, webhook verification boundary, provider-draft boundary, and database shape without requiring live GitHub or provider credentials.

## Safety Model

- No automatic GitHub action.
- AI/provider output is draft-only.
- Approval and rejection are explicit UI actions.
- Required review gates must be clear before a draft can be approved locally.
- Audit trail entries explain why a draft was generated, approved, rejected, or blocked.
- Webhook signatures are required for trusted production intake.
- Local development can accept a demo webhook without a secret, but production returns an error if `GITHUB_WEBHOOK_SECRET` is missing.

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
- `/issues/issue-1842` issue detail, review gates, local audit trail, and approval flow
- `/evals` eval run health
- `/settings` provider and webhook safety settings

## API Boundaries

- `POST /api/webhooks/github` verifies `x-hub-signature-256` when `GITHUB_WEBHOOK_SECRET` is configured. It never writes back to GitHub.
- `POST /api/provider/draft` returns a mock recommendation draft plus approval-gate summary and marks it as approval-required. It rejects non-mock providers in this slice.

## Database

The Supabase migration in `supabase/migrations` defines the first Postgres shape, including pgvector-ready issue embeddings, RLS enabled on application tables, and audit-event storage for approval boundaries.
