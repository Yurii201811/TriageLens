# TriageLens Product Context

register: product

## Purpose

TriageLens helps maintainers review inbound GitHub issues, AI-assisted triage recommendations, provider status, and eval health before any external action happens.

## Audience

Engineering maintainers and leads who already understand GitHub issue workflows and need a fast, trusted review queue.

## Primary Job

Move an issue from unreviewed signal to an approved or rejected draft recommendation while keeping every external action human-approved.

## Local Review Ledger

Version 0.2.0 keeps review work in a versioned browser store so the dashboard, queue, and issue detail share the same local state. A reviewer can identify themselves, edit and save a draft with a reason, record gate decisions, approve or reject the draft, reopen a terminal decision, and reset the demo to its seed state.

Each meaningful change records the actor, exact timestamp, previous and next state, and reviewer-provided reason. Approved and rejected issues remain locked until a reviewer explicitly reopens them.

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
