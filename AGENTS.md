# TriageLens Agent Instructions

## Source Of Truth

- Treat repository files as the source of truth.
- Read the smallest relevant set of files before changing behavior.
- If code, docs, and tickets disagree, call out the mismatch before changing behavior.

## Product Safety

- Preserve the human-in-the-loop model.
- Do not implement automatic GitHub writes, labels, comments, closures, or assignee changes without an explicit approval flow.
- Never expose secrets or environment values.
- Use mocked/demo flows unless real credentials and target repositories are intentionally provided.

## Verification

- Run the best relevant local checks.
- Use browser-based verification for rendered UI changes.
- Report checks actually run, what passed, and what remains unverified.
