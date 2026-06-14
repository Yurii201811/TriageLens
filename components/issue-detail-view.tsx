"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, GitBranch, LockKeyhole, RefreshCw, XCircle } from "lucide-react";
import { useState } from "react";
import type { AuditEntry, IssueStatus, ReviewGate, TriageIssue } from "@/lib/types";
import { reviewGateScore, reviewGateTone, summarizeReviewGates } from "@/lib/review-gates";
import { Panel, ProgressBar, RiskBadge, StatusBadge } from "@/components/ui";

type DraftResponse = {
  automaticAction: boolean;
  draft: string;
  provider: string;
  recommendation: string;
  requiredApproval: boolean;
};

export function IssueDetailView({ issue }: { issue: TriageIssue }) {
  const [status, setStatus] = useState<IssueStatus>(issue.status);
  const [recommendation, setRecommendation] = useState(issue.recommendation);
  const [draftReply, setDraftReply] = useState(issue.draftReply);
  const [auditTrail, setAuditTrail] = useState<AuditEntry[]>(issue.auditTrail);
  const [auditMessage, setAuditMessage] = useState("Approval required before posting.");
  const [isDrafting, setIsDrafting] = useState(false);
  const gateSummary = summarizeReviewGates(issue.reviewGates);
  const blockingGates = issue.reviewGates.filter((gate) => gate.required && gate.status !== "Passed");
  const canApprove = gateSummary.ready;

  async function generateMockDraft() {
    setIsDrafting(true);
    setAuditMessage("Requesting a mock provider draft. No GitHub write is being performed.");

    try {
      const response = await fetch("/api/provider/draft", {
        body: JSON.stringify({ issueId: issue.id, provider: "mock" }),
        headers: { "Content-Type": "application/json" },
        method: "POST"
      });
      const payload = (await response.json()) as Partial<DraftResponse> & { error?: string };

      if (!response.ok) {
        setAuditMessage(payload.error ?? "Mock provider draft failed locally.");
        return;
      }

      setRecommendation(payload.recommendation ?? issue.recommendation);
      setDraftReply(payload.draft ?? issue.draftReply);
      setStatus("Draft ready");
      setAuditTrail((current) => [
        {
          time: "Now",
          actor: payload.provider ?? "Mock provider",
          action: "Draft refreshed",
          detail: "Refreshed the local draft without posting, labeling, closing, or assigning on GitHub."
        },
        ...current
      ]);
      setAuditMessage(
        payload.requiredApproval && payload.automaticAction === false
          ? "Mock provider draft refreshed locally. Approval is still required before posting."
          : "Draft refreshed locally. Approval is still required before posting."
      );
    } catch {
      setAuditMessage("Mock provider draft failed locally. The issue remains unchanged on GitHub.");
    } finally {
      setIsDrafting(false);
    }
  }

  function approveDraft() {
    if (!canApprove) {
      setAuditMessage(`Approval blocked by ${blockingGates.length} required review gate.`);
      return;
    }

    setStatus("Approved");
    setAuditTrail((current) => [
      {
        time: "Now",
        actor: "Maintainer",
        action: "Draft approved locally",
        detail: "Recorded local approval only; no GitHub comment, label, closure, or assignee change was made."
      },
      ...current
    ]);
    setAuditMessage("Draft approved locally. No GitHub write was performed.");
  }

  function rejectDraft() {
    setStatus("Rejected");
    setAuditTrail((current) => [
      {
        time: "Now",
        actor: "Maintainer",
        action: "Draft rejected locally",
        detail: "Rejected the draft locally while leaving the GitHub issue unchanged."
      },
      ...current
    ]);
    setAuditMessage("Draft rejected locally. The issue remains unchanged on GitHub.");
  }

  return (
    <div className="detail-grid">
      <Panel className="span-7">
        <div className="issue-detail-head">
          <div>
            <Link className="text-link" href="/queue">
              Back to queue
            </Link>
            <h2>
              #{issue.number} {issue.title}
            </h2>
            <p>{issue.summary}</p>
          </div>
          <div className="detail-badges">
            <RiskBadge risk={issue.risk} />
            <StatusBadge status={status} />
          </div>
        </div>

        <div className="metadata-grid">
          <div>
            <span>Repository</span>
            <strong>{issue.repo}</strong>
          </div>
          <div>
            <span>Author</span>
            <strong>{issue.author}</strong>
          </div>
          <div>
            <span>Owner</span>
            <strong>{issue.owner}</strong>
          </div>
          <div>
            <span>Severity</span>
            <strong>{issue.severity}</strong>
          </div>
        </div>

        <div className="section-block">
          <div className="section-title-row">
            <h3>Required review gates</h3>
            <span className={`status-chip ${gateSummary.ready ? "success" : gateSummary.blocked > 0 ? "danger" : "warning"}`}>
              {gateSummary.ready ? "Ready for local approval" : `${gateSummary.open} open`}
            </span>
          </div>
          <div className="gate-list">
            {issue.reviewGates.map((gate) => (
              <article className={`gate-card ${reviewGateTone(gate.status)}`} key={gate.label}>
                <GateIcon gate={gate} />
                <div>
                  <strong>{gate.label}</strong>
                  <span>
                    {gate.status} by {gate.owner}
                  </span>
                  <p>{gate.detail}</p>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="section-block">
          <h3>Evidence</h3>
          <ul className="evidence-list">
            {issue.evidence.map((item) => (
              <li key={item}>
                <CheckCircle2 aria-hidden="true" size={16} />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="section-block">
          <h3>Timeline</h3>
          <div className="timeline">
            {issue.timeline.map((event) => (
              <article key={`${event.time}-${event.title}`}>
                <time>{event.time}</time>
                <div>
                  <strong>{event.title}</strong>
                  <p>{event.body}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </Panel>

      <aside className="detail-side">
        <Panel title="Approval required">
          <div className="approval-panel">
            <div className="recommendation">
              <span>Recommendation</span>
              <p>{recommendation}</p>
            </div>
            <div className="draft-box">
              <span>Draft reply</span>
              <p>{draftReply}</p>
            </div>
            <div aria-live="polite" className="approval-warning" role="status">
              <AlertTriangle aria-hidden="true" size={17} />
              <span>{auditMessage}</span>
            </div>
            {!canApprove ? (
              <div className="approval-warning subtle">
                <LockKeyhole aria-hidden="true" size={17} />
                <span>
                  Resolve {blockingGates.length} required review {blockingGates.length === 1 ? "gate" : "gates"} before approving.
                </span>
              </div>
            ) : null}
            <div className="button-row">
              <button
                className="button secondary"
                disabled={isDrafting}
                onClick={generateMockDraft}
                type="button"
              >
                <RefreshCw aria-hidden="true" size={16} />
                {isDrafting ? "Drafting..." : "Generate draft"}
              </button>
              <button className="button primary" disabled={!canApprove} onClick={approveDraft} type="button">
                <CheckCircle2 aria-hidden="true" size={16} />
                Approve draft
              </button>
              <button className="button danger" onClick={rejectDraft} type="button">
                <XCircle aria-hidden="true" size={16} />
                Reject
              </button>
            </div>
          </div>
        </Panel>

        <Panel title="Model confidence">
          <div className="stack-sm">
            <ProgressBar
              label="Confidence"
              tone={issue.confidence >= 80 ? "success" : "warning"}
              value={issue.confidence}
            />
            <ProgressBar
              label="Review gates"
              tone={gateSummary.ready ? "success" : gateSummary.blocked > 0 ? "danger" : "warning"}
              value={reviewGateScore(gateSummary)}
            />
            <div className="safety-line compact">
              <GitBranch aria-hidden="true" size={17} />
              <div>
                <strong>No automatic GitHub action</strong>
                <span>Approval updates local UI state only.</span>
              </div>
            </div>
          </div>
        </Panel>

        <Panel title="Audit trail">
          <div className="audit-list">
            {auditTrail.map((entry, index) => (
              <article key={`${entry.time}-${entry.action}-${index}`}>
                <time>{entry.time}</time>
                <div>
                  <strong>{entry.action}</strong>
                  <span>{entry.actor}</span>
                  <p>{entry.detail}</p>
                </div>
              </article>
            ))}
          </div>
        </Panel>
      </aside>
    </div>
  );
}

function GateIcon({ gate }: { gate: ReviewGate }) {
  if (gate.status === "Passed") {
    return <CheckCircle2 aria-hidden="true" size={17} />;
  }

  if (gate.status === "Blocked") {
    return <XCircle aria-hidden="true" size={17} />;
  }

  return <AlertTriangle aria-hidden="true" size={17} />;
}
