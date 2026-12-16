# TriageLens

[![CI](https://github.com/Yurii201811/TriageLens/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/Yurii201811/TriageLens/actions/workflows/ci.yml)
[![Node.js 22](https://img.shields.io/badge/Node.js-22-2563eb.svg)](package.json)
[![License MIT](https://img.shields.io/badge/license-MIT-287a50.svg)](LICENSE)

Test a bug report on two builds. Give a tester the same steps without revealing the expected result, then compare what they saw. **Nothing is posted to GitHub.**

**[Compare two builds in your browser](https://yurii201811.github.io/demos/triagelens/)** · [Retest guide](docs/retest.md) · [Run locally](#run-locally) · [Review an issue](#review-an-issue) · [Changelog](CHANGELOG.md)

![TriageLens compares two Recount Relay builds. The first says six items still need a count, even though only four rows remain.](docs/images/retest.png)

*Six items, two counts returned. Build A still asks for six. Build B shows the four that remain. [Reproduce the example](docs/retest.md#reproduce-the-inventory-example).*

The **offline worksheet** works with your own reports. Choose **Download offline app** at the bottom of the [live example](https://yurii201811.github.io/demos/triagelens/) to save a copy. A separate **review dashboard** lets you practice triage on four sample issues with an editable reply, evidence checks and a local decision history. The worksheet is available on `master` after v0.3.0.

## Run locally

Use Node.js 22 and npm. The demo uses a mock provider and needs no account, database or API key.

```bash
git clone https://github.com/Yurii201811/TriageLens.git
cd TriageLens
npm ci
npm run worksheet
```

Open `public/retest/TriageLens-Retest.html` in a current browser. Choose **New retest**, enter two build names and describe a test. Keep **Save private review** for yourself. Send only the **Download request** file to the tester. [Follow the full handoff](docs/retest.md#prepare-a-request).

To use the dashboard, run `npm run dev`. Both development and production builds generate the worksheet automatically. Run `npm run worksheet` again after changing files in `worksheet/`.

## Review an issue

1. Open the [dashboard](http://localhost:3000), choose **Needs review** and open **#1841** about stale search results. Enter a reviewer name.
2. Edit the draft, add a change note and select **Save local draft**. Select **Review gate** beside **Evidence completeness**, choose **Passed**, add a review note and select **Record gate decision**.
3. Select **Approve locally**, enter a rationale and confirm. Reload the page. **Approved locally** should still appear, with the draft locked until you choose **Reopen review**.

Use **Settings → Reset demo data** to start over. Download the ledger first if you want a copy of your decisions.

<details>
<summary>See the review dashboard</summary>

![Issue 1841 in TriageLens showing evidence checks, an editable reply and the local approval controls](docs/images/issue-review.png)

</details>

### Try a two-tab review

Open #1841 in two tabs before making a decision. In the first, start an **Evidence completeness** note such as “I can reproduce stale search in the sandbox. Production impact is unknown.” Leave the note unsaved. In the second tab, reject the draft locally with a rationale. The first tab shows the locked decision and your unsaved note in a read-only field. You can copy the note before choosing **Discard gate note**. It never became part of the saved ledger.

## How it works

- **Find a report.** The [queue](lib/queue.ts) filters by owner and status, ranks open issues and preserves the selected view while you review.
- **Review a reply.** The [review actions](lib/review-actions.ts) record reasons for edits and decisions. Required checks must pass before approval.
- **Keep a record.** The [local store](lib/review-store.ts) tracks decisions across tabs. Reviewers can download a JSON copy from Settings.

<details>
<summary>Queue filters, search and navigation</summary>

- Dashboard counts open the corresponding queue view. Blocked counts include only open issues with a blocked required gate. Approved and rejected issues remain available in their own views.
- Priority order puts open issues first, then sorts by severity and risk. Ties keep intake order. The dashboard advances as reviews finish. **Next open** stays within the current results.
- Combine an owner, a view, and a sort order. For example, [open API reviews](http://localhost:3000/queue?view=open&owner=API&sort=gates) shows open API issues with the most outstanding gates first.
- Search across issue details, evidence, drafts, and review notes. Use `#1841` for an exact issue number. A search such as `cache sandbox` requires both words and can match different fields.
- **Back to queue** preserves the view, owner, and sort order. Search text stays in memory in the current tab and clears on reload. Links omit search text.

</details>

## Local review data

**Retest worksheet.** Your work stays in this tab until you download a file. The private review includes the original report and any judgements. Choose **Open JSON** to restore it. The worksheet and the dashboard use separate file formats. [Check what each file contains](docs/retest.md#what-leaves-the-tab).

**Dashboard.** The Local Review Ledger uses `triagelens.review-workspace.v1` in browser storage for this origin. It includes the reviewer name, saved replies, gate states, decisions, and audit entries. Each decision records an actor, time, state change, and rationale. The reviewer name is self-reported.

- Save or discard draft edits before deciding. The app asks before replacing a saved edit with a different mock reply. Terminal decisions lock the draft and gates until an explicit reopen.
- Tabs share the saved ledger. If another tab changes an open confirmation, copy any unsaved rationale, dismiss the old confirmation and check the updated review before deciding again. If a review locks, you can also copy your unsaved reply, change note and gate note. These fields live only in the tab until you discard them or leave the page. This demo has no server-side synchronization or transactional multi-user locking.
- A storage warning means new work is temporary. Use **Settings → Download ledger** before closing the tab. The JSON file includes reviewer names and notes, so handle it as private data. It contains the current in-memory ledger and excludes unsaved editor text. There is no import feature.
- TriageLens preserves unreadable or incompatible stored data. **Settings → Reset demo data** asks for confirmation before clearing the local ledger and restoring the examples. An export of the current view cannot recover unreadable data.

<details>
<summary>Routes and optional integrations</summary>

| Route | Purpose |
| --- | --- |
| `/` | Queue counts, priority issue, and review progress |
| `/retest/index.html` | Manual comparison worksheet for two builds |
| `/queue` | Search, filter, and sort the local issues |
| `/issues/issue-1842` | Review a seeded issue with all required gates passed |
| `/evals` | Inspect sample eval results |
| `/settings` | Configure the reviewer, export or reset local data, and inspect provider status |

`POST /api/provider/draft` accepts a known issue ID and `provider: "mock"`. It returns a draft, required-gate summary, and blockers from the bundled example. The browser keeps its own review decisions. The API rejects malformed requests, unknown issues, and external providers.

`POST /api/webhooks/github` checks the GitHub signature when a webhook secret is configured. Development accepts unsigned demo intake without a secret. Production requires the secret. This endpoint acknowledges intake only. It does not populate the browser queue or write back to GitHub.

The [initial Supabase migration](supabase/migrations/20260601090000_initial_triage_lens.sql) defines a possible Postgres data model with issue embeddings, row-level security, and audit events. The local demo runs independently of Supabase.

</details>

## Development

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

[CI](.github/workflows/ci.yml) runs on pull requests and pushes to `master` and `main`.
For UI changes, include a test or screenshot using the [sample issues](lib/demo-data.ts) or the [worked retest](worksheet/example.ts).
Keep review decisions local and use the mock provider for tests.

[Product overview](PRODUCT.md) · [Design notes](DESIGN.md) · [Report a bug](https://github.com/Yurii201811/TriageLens/issues/new?template=bug_report.md) · [MIT license](LICENSE)
