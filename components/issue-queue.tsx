"use client";

import Link from "next/link";
import { ArrowRight, Search, X } from "lucide-react";
import { useQueue } from "@/components/queue-search";
import { EmptyState, Panel, RiskBadge, StatusBadge } from "@/components/ui";
import { defaultQueue, queueHref, queueSorts, queueViews, type QueueOptions, type QueueView } from "@/lib/queue";
import { isTerminalReview, summarizeReviewGates } from "@/lib/review-gates";

export function IssueQueue() {
  const { issues, rows, counts, options, query, setQuery } = useQueue();
  const owners = Array.from(new Set(issues.map((issue) => issue.owner))).sort();
  const hasFilters = Boolean(query || queueHref(options) !== "/queue");
  const panelTitle = `${rows.length} ${rows.length === 1 ? "issue" : "issues"}`;

  function updateOptions(changes: Partial<QueueOptions>) {
    window.history.replaceState(null, "", queueHref({ ...options, ...changes }));
  }

  function clearFilters() {
    setQuery("");
    updateOptions(defaultQueue);
  }

  return (
    <div className="stack">
      <Panel className="queue-controls">
        <div className="queue-toolbar">
          <label className="search-field">
            <Search aria-hidden="true" size={16} />
            <span className="sr-only">Search issues</span>
            <input
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search #issue, labels, notes…"
              type="search"
              value={query}
            />
          </label>
          <label className="queue-select">
            Owner
            <select onChange={(event) => updateOptions({ owner: event.target.value })} value={options.owner}>
              <option value="">All owners</option>
              {owners.map((owner) => <option key={owner}>{owner}</option>)}
            </select>
          </label>
          <label className="queue-select">
            Sort by
            <select
              onChange={(event) => updateOptions({ sort: event.target.value as QueueOptions["sort"] })}
              value={options.sort}
            >
              {Object.entries(queueSorts).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <button className="button secondary" disabled={!hasFilters} onClick={clearFilters} type="button">
            <X aria-hidden="true" size={15} /> Clear filters
          </button>
        </div>
        <div className="segmented" aria-label="Queue filter" role="group">
          {(Object.keys(queueViews) as QueueView[]).map((view) => (
            <button
              aria-pressed={options.view === view}
              className={options.view === view ? "is-selected" : ""}
              key={view}
              onClick={() => updateOptions({ view })}
              type="button"
            >
              {queueViews[view]} <span>{counts[view]}</span>
            </button>
          ))}
        </div>
      </Panel>

      <Panel
        title={panelTitle}
        action={
          <span role="status" className="queue-result-count">
            <span className="sr-only">{panelTitle} in </span>
            {queueViews[options.view]} · {queueSorts[options.sort]}
          </span>
        }
      >
        {rows.length === 0 ? (
          <EmptyState title="No matching issues" body="Clear the filters or try a different search." />
        ) : (
          <div className="issue-list">
            {rows.map((issue) => {
              const { ready, open, blocked } = summarizeReviewGates(issue.reviewGates);
              const terminal = isTerminalReview(issue);
              return (
                <Link
                  aria-label={`Review issue #${issue.number}: ${issue.title}, ${issue.severity}, ${issue.risk} risk, ${issue.status}`}
                  className="issue-list-row"
                  href={queueHref(options, `/issues/${issue.id}`)}
                  key={issue.id}
                >
                  <div className="issue-list-main">
                    <span className="mono">{issue.repo} #{issue.number} · {issue.createdAt}</span>
                    <strong>{issue.title}</strong>
                    <p>{issue.summary}</p>
                    <div className="tag-list">
                      {issue.labels.map((label) => <span key={label}>{label}</span>)}
                    </div>
                  </div>
                  <div className="issue-list-meta">
                    <div className="row gap-sm wrap">
                      <span className="mono">{issue.severity}</span>
                      <RiskBadge risk={issue.risk} />
                    </div>
                    <StatusBadge status={issue.status} />
                    <span>{issue.owner} · {issue.confidence}% confidence</span>
                    <span className={`gate-count ${terminal ? "" : blocked ? "danger" : ready ? "success" : "warning"}`}>
                      {terminal ? "Review locked" : ready ? "All review gates passed" :
                        `${open} review ${open === 1 ? "gate" : "gates"} open${blocked ? ` · ${blocked} blocked` : ""}`}
                    </span>
                  </div>
                  <ArrowRight aria-hidden="true" className="issue-open" size={17} />
                </Link>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
