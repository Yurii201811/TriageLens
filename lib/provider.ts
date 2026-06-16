import { getIssueById } from "@/lib/demo-data";
import { getApprovalBlockers, summarizeReviewGates } from "@/lib/review-gates";

export type DraftRequest = {
  issueId: string;
  provider: "mock";
};

export function createMockDraft({ issueId }: DraftRequest) {
  const issue = getIssueById(issueId);

  if (!issue) {
    return null;
  }

  return {
    provider: "Mock",
    requiredApproval: true,
    automaticAction: false,
    issueId: issue.id,
    recommendation: issue.recommendation,
    draft: issue.draftReply,
    approvalGateSummary: summarizeReviewGates(issue.reviewGates),
    approvalBlockers: getApprovalBlockers(issue.reviewGates).map((gate) => ({
      label: gate.label,
      owner: gate.owner,
      status: gate.status,
      detail: gate.detail
    })),
    auditLabel: "draft_created_without_external_action"
  };
}
