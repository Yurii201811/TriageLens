"use client";

import Link from "next/link";
import { ArrowRight, Play, ShieldCheck } from "lucide-react";
import { evalRuns, queueStats } from "@/lib/demo-data";
import { reviewGateScore, summarizeReviewGates } from "@/lib/review-gates";
import { useReviewWorkspace } from "@/components/review-workspace-provider";
import { MetricTile, Panel, ProgressBar, RiskBadge, StatusBadge } from "@/components/ui";

export function DashboardOverview() {
  const { issues } = useReviewWorkspace();
  const stats = queueStats(issues);
  const leadIssue = issues[0];
  const noAutoActionEval = evalRuns.find((run) => run.id === "eval-no-auto-action");
  const leadGateSummary = summarizeReviewGates(leadIssue.reviewGates);
  const leadGateProgress = reviewGateScore(leadGateSummary);

  return (
    <div className="dashboard-grid">
      <section aria-label="Queue summary" className="metrics-strip">
        <MetricTile label="Needs review" value={stats.needsReview} detail="Queue intake" />
        <MetricTile label="Draft ready" value={stats.drafts} tone="warning" detail="Approval required" />
        <MetricTile label="Approval-ready" value={stats.readyForApproval} tone="success" detail="All gates passed" />
        <MetricTile label="Blocked gates" value={stats.blockedGates} tone="danger" detail="Needs owner proof" />
      </section>

      <Panel className="span-7" title="Priority issue">
        <div className="issue-hero">
          <div>
            <div className="row gap-sm wrap">
              <StatusBadge status={leadIssue.status} />
              <RiskBadge risk={leadIssue.risk} />
              <span className="status-chip neutral">{leadIssue.repo}</span>
            </div>
            <h2>
              #{leadIssue.number} {leadIssue.title}
            </h2>
            <p>{leadIssue.summary}</p>
          </div>
          <Link className="button primary" href={`/issues/${leadIssue.id}`}>
            Review draft
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </div>
        <div className="gate-summary-row">
          <span
            className={
              leadGateSummary.ready
                ? "status-chip success"
                : leadGateSummary.blocked > 0
                  ? "status-chip danger"
                  : "status-chip warning"
            }
          >
            {leadGateSummary.ready ? "Approval gates clear" : `${leadGateSummary.open} gates open`}
          </span>
          <span>
            {leadGateSummary.passed}/{leadGateSummary.total} required review gates passed
          </span>
        </div>
        <div className="signal-grid">
          {leadIssue.signals.map((signal) => (
            <div className={`signal ${signal.tone}`} key={signal.label}>
              <span>{signal.label}</span>
              <strong>{signal.value}</strong>
            </div>
          ))}
        </div>
      </Panel>

      <Panel className="span-5" title="Safety gate">
        <div className="safety-stack">
          <div className="safety-line">
            <ShieldCheck aria-hidden="true" size={18} />
            <div>
              <strong>No automatic GitHub action</strong>
              <span>Drafts stay local until approved.</span>
            </div>
          </div>
          <ProgressBar
            label={noAutoActionEval?.name ?? "No automatic action"}
            value={noAutoActionEval?.score ?? 100}
            tone="success"
          />
          <ProgressBar
            label="Lead issue gates"
            value={leadGateProgress}
            tone={leadGateSummary.ready ? "success" : leadGateSummary.blocked > 0 ? "danger" : "warning"}
          />
          <Link className="button secondary" href="/evals">
            <Play aria-hidden="true" size={15} />
            Open evals
          </Link>
        </div>
      </Panel>

      <Panel className="span-12" title="Queue preview" action={<Link href="/queue">Open queue</Link>}>
        <div aria-label="Queue preview" className="queue-table compact" role="table">
          <div className="queue-table-head" role="row">
            <span role="columnheader">Issue</span>
            <span role="columnheader">Owner</span>
            <span role="columnheader">Risk</span>
            <span role="columnheader">Status</span>
            <span role="columnheader">Gates</span>
          </div>
          {issues.slice(0, 4).map((issue) => {
            const gateSummary = summarizeReviewGates(issue.reviewGates);

            return (
              <Link
                aria-label={`Review issue #${issue.number}: ${issue.title}`}
                className="queue-row"
                href={`/issues/${issue.id}`}
                key={issue.id}
                role="row"
              >
                <span role="cell">
                  <span className="queue-field-label">Issue</span>
                  <strong>#{issue.number}</strong>
                  {issue.title}
                </span>
                <span role="cell">
                  <span className="queue-field-label">Owner</span>
                  {issue.owner}
                </span>
                <span role="cell">
                  <span className="queue-field-label">Risk</span>
                  {issue.risk}
                </span>
                <span role="cell">
                  <span className="queue-field-label">Status</span>
                  {issue.status}
                </span>
                <span role="cell">
                  <span className="queue-field-label">Gates</span>
                  {gateSummary.ready ? "Ready" : `${gateSummary.open} open`}
                </span>
              </Link>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
