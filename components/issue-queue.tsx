"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { TriageIssue } from "@/lib/types";
import { summarizeReviewGates } from "@/lib/review-gates";
import { useReviewWorkspace } from "@/components/review-workspace-provider";
import { EmptyState, Panel, RiskBadge, StatusBadge } from "@/components/ui";

const filters = ["All", "Needs review", "Approval ready", "Blocked", "High risk"] as const;

function searchableIssueText(issue: TriageIssue) {
  return [
    issue.title,
    issue.repo,
    String(issue.number),
    issue.author,
    issue.owner,
    issue.risk,
    issue.severity,
    issue.status,
    issue.summary,
    issue.recommendation,
    ...issue.labels,
    ...issue.reviewGates.flatMap((gate) => [gate.label, gate.owner, gate.status, gate.detail]),
    ...issue.auditTrail.flatMap((entry) => [entry.actor, entry.action, entry.detail])
  ]
    .join(" ")
    .toLowerCase();
}

export function IssueQueue() {
  const { issues } = useReviewWorkspace();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");

  const visibleIssues = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return issues.filter((issue) => {
      const gateSummary = summarizeReviewGates(issue.reviewGates);
      const matchesFilter =
        filter === "All" ||
        issue.status === filter ||
        (filter === "Approval ready" && issue.status === "Draft ready" && gateSummary.ready) ||
        (filter === "Blocked" && gateSummary.blocked > 0) ||
        (filter === "High risk" && issue.risk === "High");
      const matchesQuery = normalized.length === 0 || searchableIssueText(issue).includes(normalized);

      return matchesFilter && matchesQuery;
    });
  }, [filter, issues, query]);

  const panelTitle = `${visibleIssues.length} ${visibleIssues.length === 1 ? "issue" : "issues"}`;
  const emptyBody =
    query.trim().length > 0
      ? `No ${filter === "All" ? "issues" : filter.toLowerCase()} match "${query.trim()}".`
      : "Adjust the queue filter.";

  return (
    <div className="stack">
      <Panel>
        <div className="queue-toolbar">
          <label className="search-field">
            <Search aria-hidden="true" size={16} />
            <span className="sr-only">Search issues</span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search issue metadata"
              type="search"
              value={query}
            />
          </label>

          <div className="segmented" aria-label="Queue filter">
            {filters.map((item) => (
              <button
                aria-pressed={filter === item}
                className={filter === item ? "is-selected" : ""}
                key={item}
                onClick={() => setFilter(item)}
                type="button"
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </Panel>

      <Panel
        title={panelTitle}
        action={
          <span aria-live="polite" className="queue-result-count">
            {filter}
          </span>
        }
      >
        {visibleIssues.length === 0 ? (
          <EmptyState title="No matching issues" body={emptyBody} />
        ) : (
          <div className="issue-list">
            {visibleIssues.map((issue) => {
              const gateSummary = summarizeReviewGates(issue.reviewGates);

              return (
                <Link
                  aria-label={`Review issue #${issue.number}: ${issue.title}`}
                  className="issue-list-row"
                  href={`/issues/${issue.id}`}
                  key={issue.id}
                >
                  <div className="issue-list-main">
                    <span className="mono">
                      {issue.repo} #{issue.number}
                    </span>
                    <strong>{issue.title}</strong>
                    <p>{issue.summary}</p>
                    <div className="tag-list">
                      {issue.labels.map((label) => (
                        <span key={label}>{label}</span>
                      ))}
                    </div>
                  </div>
                  <div className="issue-list-meta">
                    <RiskBadge risk={issue.risk} />
                    <StatusBadge status={issue.status} />
                    <span>{issue.owner}</span>
                    <span>{issue.confidence}% confidence</span>
                    <span
                      className={
                        gateSummary.ready
                          ? "status-chip success"
                          : gateSummary.blocked > 0
                            ? "status-chip danger"
                            : "status-chip warning"
                      }
                    >
                      {gateSummary.ready
                        ? "Review gates ready"
                        : `${gateSummary.open} review gates open`}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
