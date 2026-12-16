# Changelog

## Unreleased

### Added

- Compare a report on two builds using the [offline retest worksheet](docs/retest.md). Share steps without the expected result, check optional file digests, restore a private review and edit Markdown before sharing.

### Fixed

- Keep unsaved replies, draft notes, gate evidence and decision rationales available to copy after another tab changes or locks a review. Starting a different decision now requires cancelling or dismissing the open confirmation first.

## [0.3.0] - 2026-12-15

### Added

- Filter issues by owner, search by issue number and move to the next open review without losing your place in the queue.
- Download the local review ledger as JSON and see a warning when a browser cannot save changes.
- Preview a generated reply before replacing an edited draft.
- Follow the sample review from issue to decision with a screenshot and a step-by-step guide.
- Use the project under the MIT license.

### Fixed

- The sidebar now shows the version from the application package.
- Restored interactive controls in production builds.
- Kept completed reviews out of active blocker counts and aligned the dashboard, queue and issue editor.
- Protected unsaved edits and prevented stale confirmations or delayed drafts from changing a different review.
- Preserved unreadable browser data and stopped overwriting the ledger when opening another tab.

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

[0.3.0]: https://github.com/Yurii201811/TriageLens/compare/25a882b...v0.3.0
