# Changelog

## Unreleased

### Added

- Filtered dashboard links, priority ordering, owner filters, per-view counts, exact issue search, and navigation to the next open review.
- JSON downloads of the local ledger, storage warnings, and a preview before replacing saved replies.
- Unit tests and production browser checks covering local decisions, review gates, cross-tab changes, storage recovery, and mobile controls. CI also runs on `master`.

### Fixed

- Restored interactive controls in production by allowing the framework's own bootstrap scripts with a per-request nonce.
- Kept completed decisions out of active blocker counts and aligned approval readiness across the dashboard, queue, and issue editor.
- Prevented unsaved edits, stale confirmations, and delayed mock replies from silently applying to a different saved draft.
- Preserved unreadable browser data and stopped writing the ledger on load or in response to another tab.

## 0.2.0 — 2026-07-14

### Added

- A versioned Local Review Ledger shared by the dashboard, queue, issue detail, and settings views.
- Reviewer identity, editable draft recommendations, review-gate decisions, and explicit approve, reject, and reopen flows.
- Audit entries with the actor, exact timestamp, state transition, and reason.
- A Settings action that resets the local browser ledger to bundled demo data.

### Improved

- Clearer mock-mode, unsigned-demo-intake, and no-GitHub-writes posture.
- Responsive navigation, queue semantics, focus behavior, and live state feedback.

### Safety

- All review decisions remain browser-local and require human action.
- Provider output remains draft-only; no labels, comments, assignments, closures, or other GitHub changes are written.
