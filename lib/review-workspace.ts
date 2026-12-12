import { issues as seedIssues } from "@/lib/demo-data";
import { isTerminalReview, openReviewStatus } from "@/lib/review-gates";
import type { AuditEntry, IssueStatus, ReviewGateStatus, TriageIssue } from "@/lib/types";

export const REVIEW_WORKSPACE_STORAGE_KEY = "triagelens.review-workspace.v1";
export const REVIEW_WORKSPACE_VERSION = 1 as const;

export type ReviewWorkspaceState = {
  version: typeof REVIEW_WORKSPACE_VERSION;
  reviewerName: string;
  issues: TriageIssue[];
  updatedAt: string;
};

export type WorkspaceMutationResult =
  | { ok: true }
  | { ok: false; error: string };

const issueStatuses = new Set<IssueStatus>([
  "Needs review",
  "Draft ready",
  "Approved",
  "Rejected"
]);

const gateStatuses = new Set<ReviewGateStatus>(["Passed", "Needs review", "Blocked"]);

export function createSeedWorkspace(): ReviewWorkspaceState {
  return {
    version: REVIEW_WORKSPACE_VERSION,
    reviewerName: "",
    issues: cloneIssues(seedIssues),
    updatedAt: new Date().toISOString()
  };
}

export function cloneWorkspace(state: ReviewWorkspaceState): ReviewWorkspaceState {
  return {
    ...state,
    issues: cloneIssues(state.issues)
  };
}

export function parseStoredWorkspace(serialized: string | null): ReviewWorkspaceState | null {
  if (!serialized) {
    return null;
  }

  try {
    const value = JSON.parse(serialized) as unknown;

    if (!isRecord(value) || value.version !== REVIEW_WORKSPACE_VERSION) {
      return null;
    }

    if (typeof value.reviewerName !== "string" || typeof value.updatedAt !== "string") {
      return null;
    }

    if (!Array.isArray(value.issues) || value.issues.length !== seedIssues.length) {
      return null;
    }

    const storedIssues = value.issues;
    const restoredIssues = seedIssues.map((seedIssue) => {
      const storedIssue = storedIssues.find(
        (candidate) => isRecord(candidate) && candidate.id === seedIssue.id
      );

      if (!isStoredIssue(storedIssue, seedIssue)) {
        throw new Error("Invalid stored issue");
      }

      const issue = {
        ...seedIssue,
        status: storedIssue.status,
        recommendation: storedIssue.recommendation,
        draftReply: storedIssue.draftReply,
        reviewGates: seedIssue.reviewGates.map((seedGate) => {
          const storedGate = storedIssue.reviewGates.find((gate) => gate.label === seedGate.label);
          return { ...seedGate, status: storedGate?.status ?? seedGate.status };
        }),
        auditTrail: storedIssue.auditTrail.map((entry) => ({ ...entry }))
      } satisfies TriageIssue;
      const openStatus = openReviewStatus(issue);
      if (issue.status === "Approved" && openStatus !== "Draft ready") {
        throw new Error("Approved issue has an incomplete draft or required gate");
      }
      // Older ledgers marked edited drafts ready even when gates were open.
      if (!isTerminalReview(issue)) issue.status = openStatus;
      return issue;
    });

    return {
      version: REVIEW_WORKSPACE_VERSION,
      reviewerName: value.reviewerName,
      issues: restoredIssues,
      updatedAt: value.updatedAt
    };
  } catch {
    return null;
  }
}

export function addAuditEntry(
  issue: TriageIssue,
  entry: Omit<AuditEntry, "time"> & { time?: string }
) {
  issue.auditTrail = [
    {
      ...entry,
      time: entry.time ?? new Date().toISOString()
    },
    ...issue.auditTrail
  ];
}

export function validateReviewerAndNote(reviewerName: string, note: string) {
  if (!reviewerName.trim()) {
    return "Add a reviewer name before recording a decision.";
  }

  if (!note.trim()) {
    return "Add a review note so the decision has an audit rationale.";
  }

  return null;
}

function cloneIssues(issues: TriageIssue[]) {
  return issues.map((issue) => ({
    ...issue,
    labels: [...issue.labels],
    evidence: [...issue.evidence],
    reviewGates: issue.reviewGates.map((gate) => ({ ...gate })),
    signals: issue.signals.map((signal) => ({ ...signal })),
    timeline: issue.timeline.map((event) => ({ ...event })),
    auditTrail: issue.auditTrail.map((entry) => ({ ...entry }))
  }));
}

function isStoredIssue(value: unknown, seedIssue: TriageIssue): value is Pick<
  TriageIssue,
  "status" | "recommendation" | "draftReply" | "reviewGates" | "auditTrail"
> & { id: string } {
  if (!isRecord(value) || value.id !== seedIssue.id) {
    return false;
  }

  if (
    typeof value.status !== "string" ||
    !issueStatuses.has(value.status as IssueStatus) ||
    typeof value.recommendation !== "string" ||
    typeof value.draftReply !== "string" ||
    !Array.isArray(value.reviewGates) ||
    !Array.isArray(value.auditTrail)
  ) {
    return false;
  }

  const expectedGateLabels = new Set(seedIssue.reviewGates.map((gate) => gate.label));
  const gatesAreValid =
    value.reviewGates.length === seedIssue.reviewGates.length &&
    value.reviewGates.every((gate, index, gates) => {
      return (
        isRecord(gate) &&
        typeof gate.label === "string" &&
        expectedGateLabels.has(gate.label) &&
        gates.findIndex((candidate) => isRecord(candidate) && candidate.label === gate.label) === index &&
        typeof gate.owner === "string" &&
        typeof gate.status === "string" &&
        gateStatuses.has(gate.status as ReviewGateStatus) &&
        typeof gate.detail === "string" &&
        typeof gate.required === "boolean"
      );
    });

  const auditIsValid = value.auditTrail.every((entry) => {
    return (
      isRecord(entry) &&
      typeof entry.time === "string" &&
      typeof entry.actor === "string" &&
      typeof entry.action === "string" &&
      typeof entry.detail === "string"
    );
  });

  return gatesAreValid && auditIsValid;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
