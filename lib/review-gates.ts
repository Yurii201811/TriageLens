import type { ReviewGate, ReviewGateStatus, TriageIssue } from "@/lib/types";

export type ReviewGateSummary = {
  total: number;
  passed: number;
  open: number;
  blocked: number;
  ready: boolean;
};

export function summarizeReviewGates(reviewGates: ReviewGate[]): ReviewGateSummary {
  const requiredGates = reviewGates.filter((gate) => gate.required);
  const passed = requiredGates.filter((gate) => gate.status === "Passed").length;
  const blocked = requiredGates.filter((gate) => gate.status === "Blocked").length;
  const open = requiredGates.length - passed;

  return {
    total: requiredGates.length,
    passed,
    open,
    blocked,
    ready: open === 0
  };
}

export function getApprovalBlockers(reviewGates: ReviewGate[]) {
  return reviewGates.filter((gate) => gate.required && gate.status !== "Passed");
}

export function reviewGateScore(summary: ReviewGateSummary) {
  if (summary.total === 0) {
    return 100;
  }

  return Math.round((summary.passed / summary.total) * 100);
}

export function reviewGateTone(status: ReviewGateStatus) {
  if (status === "Passed") {
    return "success";
  }

  if (status === "Blocked") {
    return "danger";
  }

  return "warning";
}

export function isTerminalReview(issue: TriageIssue) {
  return issue.status === "Approved" || issue.status === "Rejected";
}

export function openReviewStatus(issue: TriageIssue) {
  return issue.draftReply.trim() && summarizeReviewGates(issue.reviewGates).ready
    ? "Draft ready"
    : "Needs review";
}

export function isApprovalReady(issue: TriageIssue) {
  return !isTerminalReview(issue) && openReviewStatus(issue) === "Draft ready";
}
