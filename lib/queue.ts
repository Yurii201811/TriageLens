import { isApprovalReady, isTerminalReview, summarizeReviewGates } from "@/lib/review-gates";
import type { TriageIssue } from "@/lib/types";

export const queueViews = {
  all: "All",
  open: "Open",
  review: "Needs review",
  ready: "Approval ready",
  blocked: "Blocked",
  high: "High risk",
  approved: "Approved",
  rejected: "Rejected"
};

export const queueSorts = {
  priority: "Priority",
  intake: "Intake order",
  confidence: "Lowest confidence",
  gates: "Most open gates"
};

export type QueueView = keyof typeof queueViews;
export type QueueOptions = {
  view: QueueView;
  owner: string;
  sort: keyof typeof queueSorts;
};

export const defaultQueue: QueueOptions = { view: "all", owner: "", sort: "priority" };

function isKey<T extends object>(value: string | null, options: T): value is keyof T & string {
  return value !== null && Object.hasOwn(options, value);
}

export function readQueueOptions(params: Pick<URLSearchParams, "get">, issues: TriageIssue[]): QueueOptions {
  const view = params.get("view");
  const owner = params.get("owner");
  const sort = params.get("sort");
  return {
    view: isKey(view, queueViews) ? view : defaultQueue.view,
    owner: owner && issues.some((issue) => issue.owner === owner) ? owner : "",
    sort: isKey(sort, queueSorts) ? sort : defaultQueue.sort
  };
}

export function queueHref(options: Partial<QueueOptions> = {}, path = "/queue") {
  const params = new URLSearchParams();
  if (options.view && options.view !== defaultQueue.view) params.set("view", options.view);
  if (options.owner) params.set("owner", options.owner);
  if (options.sort && options.sort !== defaultQueue.sort) params.set("sort", options.sort);
  return params.size ? `${path}?${params}` : path;
}

function searchableText(issue: TriageIssue) {
  return [
    issue.title, issue.repo, issue.number, issue.author, issue.owner, issue.risk,
    issue.severity, issue.status, issue.summary, issue.recommendation, issue.draftReply,
    ...issue.labels, ...issue.evidence,
    ...issue.reviewGates.flatMap((gate) => [gate.label, gate.owner, gate.status, gate.detail]),
    ...issue.auditTrail.flatMap((entry) => [entry.actor, entry.action, entry.detail])
  ].join(" ").toLowerCase();
}

function matchesSearch(issue: TriageIssue, terms: string[]) {
  if (terms.length === 0) return true;
  const text = searchableText(issue);
  return terms.every((term) =>
    /^#\d+$/.test(term) ? term === `#${issue.number}` : text.includes(term)
  );
}

function matchesView(issue: TriageIssue, view: QueueView) {
  switch (view) {
    case "all": return true;
    case "open": return !isTerminalReview(issue);
    case "review": return !isTerminalReview(issue) && !isApprovalReady(issue);
    case "ready": return isApprovalReady(issue);
    case "blocked": return !isTerminalReview(issue) && summarizeReviewGates(issue.reviewGates).blocked > 0;
    case "high": return issue.risk === "High";
    case "approved": return issue.status === "Approved";
    case "rejected": return issue.status === "Rejected";
  }
}

const riskOrder = { High: 0, Medium: 1, Low: 2 };

function comparePriority(a: TriageIssue, b: TriageIssue) {
  return Number(isTerminalReview(a)) - Number(isTerminalReview(b))
    || a.severity.localeCompare(b.severity)
    || riskOrder[a.risk] - riskOrder[b.risk];
}

export function getQueue(issues: TriageIssue[], options = defaultQueue, query = "") {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const candidates = issues.filter((issue) =>
    (!options.owner || issue.owner === options.owner) && matchesSearch(issue, terms)
  );
  const rows = candidates.filter((issue) => matchesView(issue, options.view));
  switch (options.sort) {
    case "priority": rows.sort(comparePriority); break;
    case "confidence": rows.sort((a, b) => a.confidence - b.confidence); break;
    case "gates": rows.sort((a, b) =>
      summarizeReviewGates(b.reviewGates).open - summarizeReviewGates(a.reviewGates).open
    ); break;
  }

  const counts = {} as Record<QueueView, number>;
  for (const view of Object.keys(queueViews) as QueueView[]) {
    counts[view] = candidates.filter((issue) => matchesView(issue, view)).length;
  }
  return { rows, counts };
}

export function nextOpenIssue(rows: TriageIssue[], currentId?: string) {
  const start = rows.findIndex((issue) => issue.id === currentId) + 1;
  const open = (issue: TriageIssue) => !isTerminalReview(issue) && issue.id !== currentId;
  return rows.slice(start).find(open) ?? rows.slice(0, start).find(open);
}
