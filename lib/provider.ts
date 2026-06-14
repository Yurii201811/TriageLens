import { getIssueById } from "@/lib/demo-data";
import { summarizeReviewGates } from "@/lib/review-gates";

export type DraftRequest = {
  issueId?: string;
  provider?: string;
};

export function createMockDraft({ issueId }: DraftRequest) {
  const issue = issueId ? getIssueById(issueId) : undefined;

  if (issueId && !issue) {
    return null;
  }

  return {
    provider: "Mock",
    requiredApproval: true,
    automaticAction: false,
    issueId: issue?.id ?? null,
    recommendation:
      issue?.recommendation ??
      "Create a short maintainer draft and keep the issue in manual review.",
    draft:
      issue?.draftReply ??
      "Thanks for the report. A maintainer will review the details before any action is taken.",
    approvalGateSummary: issue ? summarizeReviewGates(issue.reviewGates) : null,
    auditLabel: "draft_created_without_external_action"
  };
}
