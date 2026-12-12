"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useRef, type ComponentProps, type ReactNode, type RefObject } from "react";

const PendingReview = createContext<RefObject<boolean> | null>(null);

export function ReviewNavigationProvider({ children }: { children: ReactNode }) {
  const pendingRef = useRef(false);
  return <PendingReview.Provider value={pendingRef}>{children}</PendingReview.Provider>;
}

export function useUnsavedReview(hasChanges: boolean) {
  const pendingRef = useContext(PendingReview);
  useEffect(() => {
    if (!pendingRef || !hasChanges) return;
    pendingRef.current = true;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      pendingRef.current = false;
      window.removeEventListener("beforeunload", warn);
    };
  }, [hasChanges, pendingRef]);
}

export function ReviewLink(props: Omit<ComponentProps<typeof Link>, "onNavigate">) {
  const pendingRef = useContext(PendingReview);
  return (
    <Link
      {...props}
      onNavigate={(event) => {
        if (pendingRef?.current && !window.confirm("Leave this review and discard your unsaved edits?")) {
          event.preventDefault();
        }
      }}
    />
  );
}
