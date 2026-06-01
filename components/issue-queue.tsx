"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { TriageIssue } from "@/lib/types";
import { EmptyState, Panel, RiskBadge, StatusBadge } from "@/components/ui";

const filters = ["All", "Needs review", "Draft ready", "High risk"] as const;

export function IssueQueue({ issues }: { issues: TriageIssue[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");

  const visibleIssues = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return issues.filter((issue) => {
      const matchesFilter =
        filter === "All" ||
        issue.status === filter ||
        (filter === "High risk" && issue.risk === "High");
      const matchesQuery =
        normalized.length === 0 ||
        issue.title.toLowerCase().includes(normalized) ||
        issue.repo.toLowerCase().includes(normalized) ||
        String(issue.number).includes(normalized);

      return matchesFilter && matchesQuery;
    });
  }, [filter, issues, query]);

  return (
    <div className="stack">
      <Panel>
        <div className="queue-toolbar">
          <label className="search-field">
            <Search aria-hidden="true" size={16} />
            <span className="sr-only">Search issues</span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search issue, repo, or number"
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

      <Panel title={`${visibleIssues.length} issues`}>
        {visibleIssues.length === 0 ? (
          <EmptyState title="No matching issues" body="Adjust the search or filter." />
        ) : (
          <div className="issue-list">
            {visibleIssues.map((issue) => (
              <Link className="issue-list-row" href={`/issues/${issue.id}`} key={issue.id}>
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
                </div>
              </Link>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
