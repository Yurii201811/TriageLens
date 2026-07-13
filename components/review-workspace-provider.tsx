"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import { summarizeReviewGates } from "@/lib/review-gates";
import type { ReviewGateStatus } from "@/lib/types";
import {
  REVIEW_WORKSPACE_STORAGE_KEY,
  addAuditEntry,
  cloneWorkspace,
  createSeedWorkspace,
  parseStoredWorkspace,
  validateReviewerAndNote,
  type ReviewWorkspaceState,
  type WorkspaceMutationResult
} from "@/lib/review-workspace";

type ReviewWorkspaceContextValue = {
  issues: ReviewWorkspaceState["issues"];
  reviewerName: string;
  setReviewerName: (reviewerName: string) => void;
  updateGate: (
    issueId: string,
    gateLabel: string,
    status: ReviewGateStatus,
    note: string
  ) => WorkspaceMutationResult;
  saveDraft: (issueId: string, draftReply: string, note: string) => WorkspaceMutationResult;
  applyMockDraft: (
    issueId: string,
    recommendation: string,
    draftReply: string
  ) => WorkspaceMutationResult;
  approveIssue: (issueId: string, reason: string) => WorkspaceMutationResult;
  rejectIssue: (issueId: string, reason: string) => WorkspaceMutationResult;
  reopenIssue: (issueId: string, reason: string) => WorkspaceMutationResult;
  resetWorkspace: () => void;
};

const ReviewWorkspaceContext = createContext<ReviewWorkspaceContextValue | null>(null);

export function ReviewWorkspaceProvider({ children }: { children: ReactNode }) {
  const [workspace, setWorkspace] = useState<ReviewWorkspaceState>(createSeedWorkspace);
  const [hydrated, setHydrated] = useState(false);
  const workspaceRef = useRef(workspace);

  useEffect(() => {
    const hydrationTask = window.setTimeout(() => {
      const restored = parseStoredWorkspace(window.localStorage.getItem(REVIEW_WORKSPACE_STORAGE_KEY));

      if (restored) {
        workspaceRef.current = restored;
        setWorkspace(restored);
      }

      setHydrated(true);
    }, 0);

    return () => window.clearTimeout(hydrationTask);
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    try {
      window.localStorage.setItem(REVIEW_WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // The UI stays usable in memory when browser storage is unavailable.
    }
  }, [hydrated, workspace]);

  useEffect(() => {
    function restoreFromAnotherTab(event: StorageEvent) {
      if (event.key !== REVIEW_WORKSPACE_STORAGE_KEY) {
        return;
      }

      const restored = parseStoredWorkspace(event.newValue) ?? createSeedWorkspace();
      workspaceRef.current = restored;
      setWorkspace(restored);
    }

    window.addEventListener("storage", restoreFromAnotherTab);
    return () => window.removeEventListener("storage", restoreFromAnotherTab);
  }, []);

  const commit = useCallback(
    (mutate: (next: ReviewWorkspaceState) => WorkspaceMutationResult) => {
      const next = cloneWorkspace(workspaceRef.current);
      const result = mutate(next);

      if (!result.ok) {
        return result;
      }

      next.updatedAt = new Date().toISOString();
      workspaceRef.current = next;
      setWorkspace(next);
      return result;
    },
    []
  );

  const value = useMemo<ReviewWorkspaceContextValue>(() => {
    return {
      issues: workspace.issues,
      reviewerName: workspace.reviewerName,
      setReviewerName(reviewerName) {
        commit((next) => {
          next.reviewerName = reviewerName;
          return { ok: true };
        });
      },
      updateGate(issueId, gateLabel, status, note) {
        return commit((next) => {
          const validationError = validateReviewerAndNote(next.reviewerName, note);
          const issue = next.issues.find((candidate) => candidate.id === issueId);

          if (validationError) return { ok: false, error: validationError };
          if (!issue) return { ok: false, error: "Issue not found in the local review ledger." };
          if (issue.status === "Approved" || issue.status === "Rejected") {
            return { ok: false, error: "Reopen this review before changing a gate." };
          }

          const gate = issue.reviewGates.find((candidate) => candidate.label === gateLabel);
          if (!gate) return { ok: false, error: "Review gate not found." };
          if (gate.status === status) return { ok: false, error: `Gate is already ${status.toLowerCase()}.` };

          const previousStatus = gate.status;
          gate.status = status;
          const gateSummary = summarizeReviewGates(issue.reviewGates);
          issue.status = gateSummary.ready && issue.draftReply.trim() ? "Draft ready" : "Needs review";
          addAuditEntry(issue, {
            actor: next.reviewerName.trim(),
            action: `Review gate changed · ${gate.label}`,
            detail: `${previousStatus} → ${status}. Rationale: ${note.trim()}`
          });
          return { ok: true };
        });
      },
      saveDraft(issueId, draftReply, note) {
        return commit((next) => {
          const validationError = validateReviewerAndNote(next.reviewerName, note);
          const issue = next.issues.find((candidate) => candidate.id === issueId);

          if (validationError) return { ok: false, error: validationError };
          if (!issue) return { ok: false, error: "Issue not found in the local review ledger." };
          if (issue.status === "Approved" || issue.status === "Rejected") {
            return { ok: false, error: "Reopen this review before editing its draft." };
          }
          if (!draftReply.trim()) return { ok: false, error: "Draft reply cannot be empty." };
          if (draftReply.trim() === issue.draftReply.trim()) {
            return { ok: false, error: "Change the draft before saving it." };
          }

          const previousLength = issue.draftReply.length;
          issue.draftReply = draftReply.trim();
          issue.status = "Draft ready";
          addAuditEntry(issue, {
            actor: next.reviewerName.trim(),
            action: "Local draft saved",
            detail: `Draft changed from ${previousLength} to ${issue.draftReply.length} characters. Rationale: ${note.trim()}`
          });
          return { ok: true };
        });
      },
      applyMockDraft(issueId, recommendation, draftReply) {
        return commit((next) => {
          const issue = next.issues.find((candidate) => candidate.id === issueId);
          if (!next.reviewerName.trim()) {
            return { ok: false, error: "Add a reviewer name before requesting a mock draft." };
          }
          if (!issue) return { ok: false, error: "Issue not found in the local review ledger." };
          if (issue.status === "Approved" || issue.status === "Rejected") {
            return { ok: false, error: "Reopen this review before refreshing its draft." };
          }

          issue.recommendation = recommendation;
          issue.draftReply = draftReply;
          issue.status = "Draft ready";
          addAuditEntry(issue, {
            actor: "Mock provider",
            action: "Local draft refreshed",
            detail: `Requested by ${next.reviewerName.trim()}. No comment, label, closure, or assignee change was made.`
          });
          return { ok: true };
        });
      },
      approveIssue(issueId, reason) {
        return commit((next) => {
          const validationError = validateReviewerAndNote(next.reviewerName, reason);
          const issue = next.issues.find((candidate) => candidate.id === issueId);
          if (validationError) return { ok: false, error: validationError };
          if (!issue) return { ok: false, error: "Issue not found in the local review ledger." };
          if (issue.status === "Approved" || issue.status === "Rejected") {
            return { ok: false, error: "This review already has a terminal decision." };
          }
          if (!summarizeReviewGates(issue.reviewGates).ready) {
            return { ok: false, error: "All required review gates must pass before approval." };
          }
          if (!issue.draftReply.trim()) return { ok: false, error: "A non-empty draft is required for approval." };

          const previousStatus = issue.status;
          issue.status = "Approved";
          addAuditEntry(issue, {
            actor: next.reviewerName.trim(),
            action: "Draft approved locally",
            detail: `${previousStatus} → Approved. Rationale: ${reason.trim()}. GitHub remained unchanged.`
          });
          return { ok: true };
        });
      },
      rejectIssue(issueId, reason) {
        return commit((next) => {
          const validationError = validateReviewerAndNote(next.reviewerName, reason);
          const issue = next.issues.find((candidate) => candidate.id === issueId);
          if (validationError) return { ok: false, error: validationError };
          if (!issue) return { ok: false, error: "Issue not found in the local review ledger." };
          if (issue.status === "Approved" || issue.status === "Rejected") {
            return { ok: false, error: "This review already has a terminal decision." };
          }

          const previousStatus = issue.status;
          issue.status = "Rejected";
          addAuditEntry(issue, {
            actor: next.reviewerName.trim(),
            action: "Draft rejected locally",
            detail: `${previousStatus} → Rejected. Rationale: ${reason.trim()}. GitHub remained unchanged.`
          });
          return { ok: true };
        });
      },
      reopenIssue(issueId, reason) {
        return commit((next) => {
          const validationError = validateReviewerAndNote(next.reviewerName, reason);
          const issue = next.issues.find((candidate) => candidate.id === issueId);
          if (validationError) return { ok: false, error: validationError };
          if (!issue) return { ok: false, error: "Issue not found in the local review ledger." };
          if (issue.status !== "Approved" && issue.status !== "Rejected") {
            return { ok: false, error: "This review is already open." };
          }

          const previousStatus = issue.status;
          issue.status = "Needs review";
          addAuditEntry(issue, {
            actor: next.reviewerName.trim(),
            action: "Review reopened",
            detail: `${previousStatus} → Needs review. Rationale: ${reason.trim()}`
          });
          return { ok: true };
        });
      },
      resetWorkspace() {
        const reset = createSeedWorkspace();
        workspaceRef.current = reset;
        setWorkspace(reset);
        try {
          window.localStorage.removeItem(REVIEW_WORKSPACE_STORAGE_KEY);
        } catch {
          // The in-memory reset still succeeds when browser storage is unavailable.
        }
      }
    };
  }, [commit, workspace.issues, workspace.reviewerName]);

  return (
    <ReviewWorkspaceContext.Provider value={value}>
      {children}
    </ReviewWorkspaceContext.Provider>
  );
}

export function useReviewWorkspace() {
  const value = useContext(ReviewWorkspaceContext);

  if (!value) {
    throw new Error("useReviewWorkspace must be used inside ReviewWorkspaceProvider");
  }

  return value;
}
