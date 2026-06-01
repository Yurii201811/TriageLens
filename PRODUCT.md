# TriageLens Product Context

register: product

## Purpose

TriageLens helps maintainers review inbound GitHub issues, AI-assisted triage recommendations, provider status, and eval health before any external action happens.

## Audience

Engineering maintainers and leads who already understand GitHub issue workflows and need a fast, trusted review queue.

## Primary Job

Move an issue from unreviewed signal to an approved or rejected draft recommendation while keeping every external action human-approved.

## Tone

Technical, utilitarian, calm, evidence-first.

## Safety Principles

- Drafts are local until a human approves.
- Webhooks are verified before being accepted as trusted input.
- Provider output is treated as assistive evidence, not authority.
- Audit events should explain who approved what and when.
- Mock mode must remain obvious in local demos.
