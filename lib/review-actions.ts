import { isApprovalReady, isTerminalReview, openReviewStatus } from "@/lib/review-gates";
import { addAuditEntry, validateReviewerAndNote, type WorkspaceMutationResult } from "@/lib/review-workspace";
import type { ReviewGateStatus, TriageIssue } from "@/lib/types";

export type DecisionMode = "approve" | "reject" | "reopen";
export type ReviewAction =
  | { type: DecisionMode; note: string }
  | { type: "gate"; label: string; status: ReviewGateStatus; note: string }
  | { type: "save"; draft: string; note: string }
  | { type: "mock"; response: unknown };

export function isMockDraft(value: unknown, issueId: string): value is { draft: string; recommendation: string } {
  if (!value || typeof value !== "object") return false;
  const response = value as Record<string, unknown>;
  return response.issueId === issueId && response.provider === "Mock"
    && response.requiredApproval === true && response.automaticAction === false
    && typeof response.draft === "string" && Boolean(response.draft.trim())
    && typeof response.recommendation === "string" && Boolean(response.recommendation.trim());
}

// Operate on a private copy. The store only publishes successful transitions.
export function applyReviewAction(
  issue: TriageIssue,
  reviewerName: string,
  action: ReviewAction
): WorkspaceMutationResult {
  const actor = reviewerName.trim();
  const previous = issue.status;
  const terminal = isTerminalReview(issue);
  if (terminal && action.type !== "reopen") {
    return { ok: false, error: "Reopen this review before making changes." };
  }
  if (!terminal && action.type === "reopen") {
    return { ok: false, error: "This review is already open." };
  }

  if (action.type === "mock") {
    if (!actor) return { ok: false, error: "Add a reviewer name before requesting a mock draft." };
    if (!isMockDraft(action.response, issue.id)) {
      return { ok: false, error: "The mock response did not match this review. Your draft is unchanged." };
    }
    issue.recommendation = action.response.recommendation;
    issue.draftReply = action.response.draft;
    issue.status = openReviewStatus(issue);
    addAuditEntry(issue, {
      actor: "Mock provider",
      action: "Local draft refreshed",
      detail: `${previous} → ${issue.status}. Requested by ${actor}. GitHub remained unchanged.`
    });
    return { ok: true };
  }

  const error = validateReviewerAndNote(actor, action.note);
  if (error) return { ok: false, error };
  let title: string;
  let detail = "";
  switch (action.type) {
    case "gate": {
      const gate = issue.reviewGates.find((item) => item.label === action.label);
      if (!gate) return { ok: false, error: "Review gate not found." };
      if (gate.status === action.status) return { ok: false, error: "Choose a different gate status." };
      title = `Review gate changed · ${gate.label}`;
      detail = `Gate: ${gate.status} → ${action.status}. `;
      gate.status = action.status;
      issue.status = openReviewStatus(issue);
      break;
    }
    case "save": {
      const draft = action.draft.trim();
      if (!draft) return { ok: false, error: "Draft reply cannot be empty." };
      if (draft === issue.draftReply.trim()) return { ok: false, error: "Change the draft before saving it." };
      title = "Local draft saved";
      detail = `Draft changed from ${issue.draftReply.length} to ${draft.length} characters. `;
      issue.draftReply = draft;
      issue.status = openReviewStatus(issue);
      break;
    }
    case "approve":
      if (!isApprovalReady(issue)) {
        return { ok: false, error: "A saved draft and all required gates are needed for approval." };
      }
      title = "Draft approved locally";
      issue.status = "Approved";
      break;
    case "reject":
      title = "Draft rejected locally";
      issue.status = "Rejected";
      break;
    case "reopen":
      title = "Review reopened";
      issue.status = openReviewStatus(issue);
      break;
  }

  addAuditEntry(issue, {
    actor,
    action: title,
    detail: `${detail}${previous} → ${issue.status}. Rationale: ${action.note.trim()}`
  });
  return { ok: true };
}
