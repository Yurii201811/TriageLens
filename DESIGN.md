# TriageLens Design System

## Register

Product UI. Design serves review speed, trust, and error prevention.

## Scene

A maintainer is reviewing issue risk on a wide monitor during normal work hours, with enough ambient light that a restrained light interface is easier to scan than a dark console.

## Color Strategy

Restrained product palette with cool graphite neutrals, teal for verified or active states, amber for caution, and red only for blocking risk.

## Typography

System sans stack for all UI, labels, data, and controls. Fixed rem scale. No display fonts.

## Component Rules

- Panels use 8px radius or less.
- Tables and lists stay dense but readable.
- Status chips use both text and color.
- Primary actions must have visible focus states.
- No automatic GitHub action copy must remain visible in the shell.
- Review-gate decisions use inline controls with an explicit reason instead of hidden or automatic transitions.
- Approval, rejection, and reopening require an inline confirmation step and keep their local-only scope visible.
- Terminal review states lock draft and gate controls until the issue is reopened.
- State changes announce concise feedback and remain consistent across dashboard, queue, and issue detail views.
- Narrow screens keep the main review actions reachable without horizontal scrolling. The issue navigation includes a jump to the decision panel when it stacks below the evidence.
- Dashboard totals link to their queue views. Filter counts reflect the current owner and search, and selected states stay visible after review.
- Storage warnings stay visible across routes. A different generated reply is shown for comparison before it can replace a saved edit.
- The retest worksheet labels private fields separately from the tester’s request. Observations stay beside the corresponding build and judgement. A blocked run displays the reason in place of a judgement control.
- Show download feedback beside the action that produced the file. Keep private notes out of the initial Markdown preview.

## Hallmark Stamp

Hallmark pre-emit critique target: Philosophy 5, Hierarchy 4, Execution 5, Specificity 4, Restraint 5, Variety 4.
