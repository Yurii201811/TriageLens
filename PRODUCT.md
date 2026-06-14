# TriageLens Product Context

register: product

## Purpose

TriageLens helps maintainers review inbound GitHub issues, AI-assisted triage recommendations, provider status, and eval health before any external action happens.

## Audience

Engineering maintainers and leads who already understand GitHub issue workflows and need a fast, trusted review queue.

## Primary Job

Move an issue from unreviewed signal to an approved or rejected draft recommendation while keeping every external action human-approved.

## Review Gates

Each issue should make required gates explicit before approval. The local demo covers webhook authenticity, sensitive-data checks, owner routing, evidence completeness, and the external-action lock. Approval readiness is derived from those gates rather than issue status alone.

## Tone

Technical, utilitarian, calm, evidence-first.

## Safety Principles

- Drafts are local until a human approves.
- Webhooks are verified before being accepted as trusted input.
- Provider output is treated as assistive evidence, not authority.
- Audit events should explain who approved what and when.
- Mock mode must remain obvious in local demos.
