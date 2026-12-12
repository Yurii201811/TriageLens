"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { createReviewStore } from "@/lib/review-store";
import { REVIEW_WORKSPACE_STORAGE_KEY } from "@/lib/review-workspace";

type Store = ReturnType<typeof createReviewStore>;
const ReviewWorkspaceContext = createContext<Store | null>(null);

export function ReviewWorkspaceProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => createReviewStore(() => window.localStorage));

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === REVIEW_WORKSPACE_STORAGE_KEY || event.key === null) store.refresh();
    }
    window.addEventListener("storage", sync);
    store.refresh();
    return () => window.removeEventListener("storage", sync);
  }, [store]);

  return <ReviewWorkspaceContext.Provider value={store}>{children}</ReviewWorkspaceContext.Provider>;
}

export function useReviewWorkspace() {
  const store = useContext(ReviewWorkspaceContext);
  if (!store) throw new Error("useReviewWorkspace must be used inside ReviewWorkspaceProvider");

  const { workspace, persistence } = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return {
    workspace,
    issues: workspace.issues,
    reviewerName: workspace.reviewerName,
    persistence,
    setReviewerName: store.setReviewerName,
    recordReview: store.recordReview,
    resetWorkspace: store.reset
  };
}
