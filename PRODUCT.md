# TriageLens Product Context

register: product

## Purpose

TriageLens helps maintainers review inbound GitHub issues, AI-assisted triage recommendations, provider status, and eval health before any external action happens.

## Audience

Engineering maintainers and leads who already understand GitHub issue workflows and need a fast, trusted review queue.

## Primary Job

Move an issue from unreviewed signal to an approved or rejected draft recommendation while keeping every external action human-approved.

## Review Queue

The dashboard and queue use the same approval and blocking rules. Priority favors open work, then severity and risk. Blocked counts exclude terminal decisions. A maintainer can narrow work by owner and review state, sort it, and follow the next open issue within those results. Only non-sensitive filter choices belong in queue links. Search text can contain review notes and stays in tab memory.

## Manual retest

A maintainer can use the separate [retest worksheet](docs/retest.md) to check a real report on two builds. Both runs follow the same procedure. The tester sees the steps, question and build references. The maintainer keeps the original report, impact and expectation in a private file and decides what each returned observation means.

A blocked run leaves the comparison incomplete. A file digest can reveal a different build, but the observations remain self-reported. Replacing a pair clears both judgements after confirmation. The worksheet never runs the builds, grants a dashboard approval, posts to GitHub or writes to the local ledger. Only downloaded files persist.

## Local Review Ledger

TriageLens keeps review work in a versioned browser store so the dashboard, queue, and issue detail share the same local state. A reviewer can identify themselves, edit and save a draft with a reason, record gate decisions, approve or reject the draft, reopen a terminal decision, and reset the demo to its seed state.

Each meaningful change records the actor, exact timestamp, previous and next state, and reviewer-provided reason. Approved and rejected issues remain locked until a reviewer explicitly reopens them.

The editor asks reviewers to save or discard changes before deciding. Replacing a saved edit with a different mock response requires confirmation. Stale decisions must be reviewed again after a ledger change. If storage fails, the app warns about temporary changes and offers a local JSON download. Reset requires explicit confirmation.

If another tab locks an open review, unsaved text remains available to copy in the original tab. Stale rationales cannot be submitted or silently transferred to a different decision. Only recorded edits and decisions appear in ledger downloads.

## Review Gates

Each issue should make required gates explicit before approval. The local demo covers webhook authenticity, sensitive-data checks, owner routing, evidence completeness, and the external-action lock. Approval readiness is derived from those gates rather than issue status alone.

## Tone

Technical, utilitarian, calm, evidence-first.

## Safety Principles

- Drafts are local until a human approves.
- A local approval is a ledger decision, not authorization for an external write.
- Webhooks are verified before being accepted as trusted input.
- Provider output is treated as assistive evidence, not authority.
- Audit events explain who changed what, when, and why.
- Mock mode must remain obvious in local demos.
- No review action writes labels, comments, assignments, closures, or other changes to GitHub.
