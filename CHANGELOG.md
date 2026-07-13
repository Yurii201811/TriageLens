# Changelog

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
