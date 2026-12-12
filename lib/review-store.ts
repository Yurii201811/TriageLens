import {
  REVIEW_WORKSPACE_STORAGE_KEY as key,
  cloneWorkspace,
  createSeedWorkspace,
  parseStoredWorkspace,
  type ReviewWorkspaceState,
  type WorkspaceMutationResult
} from "@/lib/review-workspace";
import { applyReviewAction, type ReviewAction } from "@/lib/review-actions";
import type { TriageIssue } from "@/lib/types";

type LocalStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Snapshot = {
  workspace: ReviewWorkspaceState;
  persistence: "loading" | "local" | "unavailable" | "invalid";
};

const conflict = {
  ok: false,
  error: "The ledger changed. Check the latest draft and gates before trying again."
} as const;

export function createReviewStore(storage: () => LocalStorage) {
  let snapshot: Snapshot = { workspace: createSeedWorkspace(), persistence: "loading" };
  const initialSnapshot = snapshot;
  let lastStored: string | null = null;
  const listeners = new Set<() => void>();

  function publish(workspace: ReviewWorkspaceState, persistence: Snapshot["persistence"]) {
    snapshot = { workspace, persistence };
    listeners.forEach((listener) => listener());
  }

  function restore(raw: string | null) {
    lastStored = raw;
    const restored = parseStoredWorkspace(raw);
    if (raw !== null && !restored) {
      // Preserve unreadable data for recovery until a user explicitly resets it.
      publish(snapshot.workspace, "invalid");
    } else {
      publish(restored ?? createSeedWorkspace(), "local");
    }
  }

  function refresh() {
    // Never replace unsaved in-memory work with a later storage event.
    if (snapshot.persistence === "invalid" || snapshot.persistence === "unavailable") return;
    try {
      const raw = storage().getItem(key);
      if (snapshot.persistence === "loading" || raw !== lastStored) restore(raw);
    } catch {
      publish(snapshot.workspace, "unavailable");
    }
  }

  function commit(next: ReviewWorkspaceState): WorkspaceMutationResult {
    if (snapshot.persistence === "loading") return { ok: false, error: "Loading the local ledger." };
    next.updatedAt = new Date().toISOString();
    if (snapshot.persistence === "local") {
      try {
        const local = storage();
        const current = local.getItem(key);
        if (current !== lastStored) {
          restore(current);
          return conflict;
        }
        const data = JSON.stringify(next);
        local.setItem(key, data);
        lastStored = data;
      } catch {
        publish(next, "unavailable");
        return { ok: true };
      }
    }
    publish(next, snapshot.persistence);
    return { ok: true };
  }

  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => initialSnapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    refresh,
    setReviewerName(reviewerName: string) {
      return commit({ ...snapshot.workspace, reviewerName });
    },
    recordReview(expected: TriageIssue, reviewer: string, action: ReviewAction): WorkspaceMutationResult {
      const { workspace } = snapshot;
      const index = workspace.issues.indexOf(expected);
      if (index < 0 || workspace.reviewerName !== reviewer) return conflict;
      const next = cloneWorkspace(workspace);
      const result = applyReviewAction(next.issues[index], reviewer, action);
      return result.ok ? commit(next) : result;
    },
    reset(): WorkspaceMutationResult {
      try {
        const local = storage();
        const current = local.getItem(key);
        if (current !== lastStored) {
          // Keep any memory-only changes until the reviewer chooses how to recover.
          if (snapshot.persistence === "local") restore(current);
          return conflict;
        }
        local.removeItem(key);
      } catch {
        return { ok: false, error: "Browser storage is unavailable. No review data was reset." };
      }
      restore(null);
      return { ok: true };
    }
  };
}
