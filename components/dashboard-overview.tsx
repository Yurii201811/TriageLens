"use client";

import Link from "next/link";
import { ArrowRight, GitCompareArrows, Play, ShieldCheck } from "lucide-react";
import { evalRuns } from "@/lib/demo-data";
import { getQueue, nextOpenIssue, queueHref } from "@/lib/queue";
import { isTerminalReview, reviewGateScore, summarizeReviewGates } from "@/lib/review-gates";
import { useQueueSearch } from "@/components/queue-search";
import { useReviewWorkspace } from "@/components/review-workspace-provider";
import { EmptyState, Panel, ProgressBar, RiskBadge, StatusBadge } from "@/components/ui";

const metrics = [
  { view: "open", label: "Open reviews", tone: "neutral", detail: "Awaiting a decision" },
  { view: "review", label: "Needs review", tone: "warning", detail: "Draft or gates pending" },
  { view: "ready", label: "Approval-ready", tone: "success", detail: "All gates passed" },
  { view: "blocked", label: "Blocked", tone: "danger", detail: "Open issues with blockers" }
] as const;

export function DashboardOverview() {
  const { issues } = useReviewWorkspace();
  const [, setQuery] = useQueueSearch();
  const { rows, counts } = getQueue(issues);
  const lead = nextOpenIssue(rows);
  const gates = lead && summarizeReviewGates(lead.reviewGates);
  const noAutoActionEval = evalRuns.find((run) => run.id === "eval-no-auto-action");
  const clearSearch = () => setQuery("");

  return (
    <div className="dashboard-grid">
      <section aria-label="Queue summary" className="metrics-strip">
        {metrics.map(({ view, label, tone, detail }) => (
          <Link key={view} className={`metric-tile ${tone}`} href={queueHref({ view })} onNavigate={clearSearch}>
            <span>{label} <ArrowRight aria-hidden="true" size={14} /></span>
            <strong>{counts[view]}</strong>
            <small>{detail}</small>
          </Link>
        ))}
      </section>

      <Panel className="span-7" title="Priority issue">
        {lead && gates ? (
          <>
            <div className="issue-hero">
              <div>
                <div className="row gap-sm wrap">
                  <StatusBadge status={lead.status} />
                  <RiskBadge risk={lead.risk} />
                  <span className="status-chip neutral">{lead.severity} · {lead.owner}</span>
                </div>
                <h2>#{lead.number} {lead.title}</h2>
                <p>{lead.summary}</p>
              </div>
              <Link className="button primary" href={`/issues/${lead.id}`} onNavigate={clearSearch}>
                Review draft
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </div>
            <div className="gate-summary-row">
              <span className={`status-chip ${gates.ready ? "success" : gates.blocked ? "danger" : "warning"}`}>
                {gates.ready ? "Approval gates clear" : `${gates.open} ${gates.open === 1 ? "gate" : "gates"} open`}
              </span>
              <span>{gates.passed}/{gates.total} required review gates passed</span>
            </div>
            <div className="signal-grid">
              {lead.signals.map((signal) => (
                <div className={`signal ${signal.tone}`} key={signal.label}>
                  <span>{signal.label}</span>
                  <strong>{signal.value}</strong>
                </div>
              ))}
            </div>
          </>
        ) : (
          <EmptyState title="All reviews complete" body="Open an issue in the queue to revisit a local decision." />
        )}
      </Panel>

      <Panel className="span-5" title="Safety gate">
        <div className="safety-stack">
          <div className="safety-line">
            <ShieldCheck aria-hidden="true" size={18} />
            <div>
              <strong>No automatic GitHub action</strong>
              <span>Drafts and decisions stay local, even after approval.</span>
            </div>
          </div>
          {noAutoActionEval && (
            <ProgressBar label={noAutoActionEval.name} value={noAutoActionEval.score} tone="success" />
          )}
          {gates && (
            <ProgressBar
              label="Priority issue gates"
              value={reviewGateScore(gates)}
              tone={gates.ready ? "success" : gates.blocked ? "danger" : "warning"}
            />
          )}
          <Link className="button secondary" href="/evals">
            <Play aria-hidden="true" size={15} />
            Open evals
          </Link>
        </div>
      </Panel>

      <aside className="span-12 retest-entry" aria-labelledby="retest-title">
        <GitCompareArrows aria-hidden="true" size={22} />
        <div>
          <h2 id="retest-title">Test a report on two builds</h2>
          <p>Give a tester the steps without your expected answer. Compare their observations in a separate offline worksheet.</p>
        </div>
        <a className="button secondary" href="/retest/index.html">
          Open worksheet <ArrowRight aria-hidden="true" size={15} />
        </a>
      </aside>

      <Panel className="span-12" title="Queue preview" action={<Link href="/queue" onNavigate={clearSearch}>Open queue</Link>}>
        <div className="queue-table compact">
          <div className="queue-table-head" aria-hidden="true">
            <span>Issue</span><span>Owner</span><span>Risk</span><span>Status</span><span>Gates</span>
          </div>
          {rows.slice(0, 4).map((issue) => {
            const summary = summarizeReviewGates(issue.reviewGates);
            return (
              <Link className="queue-row" href={`/issues/${issue.id}`} key={issue.id} onNavigate={clearSearch}>
                <span><strong>#{issue.number}</strong>{issue.title}</span>
                <span><span className="queue-field-label">Owner</span>{issue.owner}</span>
                <span><span className="queue-field-label">Risk</span>{issue.risk}</span>
                <span><span className="queue-field-label">Status</span>{issue.status}</span>
                <span>
                  <span className="queue-field-label">Gates</span>
                  {isTerminalReview(issue) ? "Locked" : summary.ready ? "Ready" : `${summary.open} open`}
                </span>
              </Link>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
