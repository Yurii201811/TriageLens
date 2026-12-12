"use client";

import { createContext, useContext, useState, type ReactNode, type Dispatch, type SetStateAction } from "react";
import { useSearchParams } from "next/navigation";
import { getQueue, readQueueOptions } from "@/lib/queue";
import { useReviewWorkspace } from "@/components/review-workspace-provider";

// Search can include private notes. Keep it in this tab, out of links and server logs.
const SearchContext = createContext<[string, Dispatch<SetStateAction<string>>] | null>(null);

export function QueueSearchProvider({ children }: { children: ReactNode }) {
  const search = useState("");
  return <SearchContext.Provider value={search}>{children}</SearchContext.Provider>;
}

export function useQueueSearch() {
  const search = useContext(SearchContext);
  if (!search) throw new Error("Queue search requires QueueSearchProvider");
  return search;
}

export function useQueue() {
  const { issues } = useReviewWorkspace();
  const [query, setQuery] = useQueueSearch();
  const options = readQueueOptions(useSearchParams(), issues);
  return { ...getQueue(issues, options, query), issues, options, query, setQuery };
}
