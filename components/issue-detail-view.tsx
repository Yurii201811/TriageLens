"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  LockKeyhole,
  PencilLine,
  RefreshCw,
  RotateCcw,
  Save,
  UserRound,
  XCircle
} from "lucide-react";
import { useState } from "react";
import { useReviewWorkspace } from "@/components/review-workspace-provider";
import { Panel, ProgressBar, RiskBadge, StatusBadge } from "@/components/ui";
import { reviewGateScore, reviewGateTone, summarizeReviewGates } from "@/lib/review-gates";
import type { AuditEntry, ReviewGate, ReviewGateStatus, TriageIssue } from "@/lib/types";

type DraftResponse = {
  automaticAction: boolean;
  draft: string;
  provider: string;
  recommendation: string;
  requiredApproval: boolean;
};

type GateEditor = {
  label: string;
  note: string;
  status: ReviewGateStatus;
};

type DecisionMode = "approve" | "reject" | "reopen";

export function IssueDetailView({ issue: seedIssue }: { issue: TriageIssue }) {
  const {
    applyMockDraft,
    approveIssue,
    issues,
    rejectIssue,
    reopenIssue,
    reviewerName,
    saveDraft,
    setReviewerName,
    updateGate
  } = useReviewWorkspace();
  const issue = issues.find((candidate) => candidate.id === seedIssue.id) ?? seedIssue;
  const [draftEdit, setDraftEdit] = useState<{ issueId: string; value: string } | null>(null);
  const [draftNote, setDraftNote] = useState("");
  const [gateEditor, setGateEditor] = useState<GateEditor | null>(null);
  const [decisionMode, setDecisionMode] = useState<DecisionMode | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [message, setMessage] = useState("No GitHub action can be performed from this review.");
  const [isDrafting, setIsDrafting] = useState(false);
  const draftReply = draftEdit?.issueId === issue.id ? draftEdit.value : issue.draftReply;
  const gateSummary = summarizeReviewGates(issue.reviewGates);
  const blockingGates = issue.reviewGates.filter((gate) => gate.required && gate.status !== "Passed");
  const isTerminal = issue.status === "Approved" || issue.status === "Rejected";
  const canApprove = gateSummary.ready && Boolean(issue.draftReply.trim()) && !isTerminal;

  async function generateMockDraft() {
    setIsDrafting(true);
    setMessage("Requesting a mock draft. GitHub remains unchanged.");

    try {
      const response = await fetch("/api/provider/draft", {
        body: JSON.stringify({ issueId: issue.id, provider: "mock" }),
        headers: { "Content-Type": "application/json" },
        method: "POST"
      });
      const payload = (await response.json()) as Partial<DraftResponse> & { error?: string };

      if (!response.ok) {
        setMessage(payload.error ?? "Mock provider draft failed locally.");
        return;
      }

      const result = applyMockDraft(
        issue.id,
        payload.recommendation ?? issue.recommendation,
        payload.draft ?? issue.draftReply
      );

      if (!result.ok) {
        setMessage(result.error);
        return;
      }

      setDraftEdit(null);
      setDraftNote("");
      setMessage(
        payload.requiredApproval && payload.automaticAction === false
          ? "Mock draft refreshed locally. Human approval is still required."
          : "Mock draft refreshed locally."
      );
    } catch {
      setMessage("Mock provider draft failed locally. GitHub remains unchanged.");
    } finally {
      setIsDrafting(false);
    }
  }

  function recordGateDecision() {
    if (!gateEditor) return;

    const result = updateGate(issue.id, gateEditor.label, gateEditor.status, gateEditor.note);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }

    setGateEditor(null);
    setMessage(`${gateEditor.label} recorded in the local audit trail.`);
  }

  function recordDraft() {
    const result = saveDraft(issue.id, draftReply, draftNote);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }

    setDraftEdit(null);
    setDraftNote("");
    setMessage("Draft saved to this browser with an audit rationale.");
  }

  function recordDecision() {
    if (!decisionMode) return;

    const result =
      decisionMode === "approve"
        ? approveIssue(issue.id, decisionReason)
        : decisionMode === "reject"
          ? rejectIssue(issue.id, decisionReason)
          : reopenIssue(issue.id, decisionReason);

    if (!result.ok) {
      setMessage(result.error);
      return;
    }

    const resultLabel =
      decisionMode === "approve" ? "Approval" : decisionMode === "reject" ? "Rejection" : "Reopen decision";
    setDecisionMode(null);
    setDecisionReason("");
    setMessage(`${resultLabel} recorded locally. GitHub remains unchanged.`);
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
            <StatusBadge status={issue.status} />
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
            <div>
              <h3>Required review gates</h3>
              <p className="section-copy">Record each gate with a reviewer and rationale before local approval.</p>
            </div>
            <span className={`status-chip ${gateSummary.ready ? "success" : gateSummary.blocked > 0 ? "danger" : "warning"}`}>
              {gateSummary.ready ? "Ready for local approval" : `${gateSummary.open} open`}
            </span>
          </div>
          <div className="gate-list">
            {issue.reviewGates.map((gate) => {
              const isEditing = gateEditor?.label === gate.label;

              return (
                <article className={`gate-row ${reviewGateTone(gate.status)}`} key={gate.label}>
                  <div className="gate-row-main">
                    <GateIcon gate={gate} />
                    <div>
                      <strong>{gate.label}</strong>
                      <span>
                        {gate.status} · {gate.owner}
                      </span>
                      <p>{gate.detail}</p>
                    </div>
                    {!isTerminal ? (
                      <button
                        aria-expanded={isEditing}
                        className="button secondary gate-edit-button"
                        onClick={() =>
                          setGateEditor(
                            isEditing
                              ? null
                              : { label: gate.label, note: "", status: gate.status }
                          )
                        }
                        type="button"
                      >
                        <PencilLine aria-hidden="true" size={15} />
                        {isEditing ? "Close" : "Review gate"}
                      </button>
                    ) : null}
                  </div>
                  {isEditing && gateEditor ? (
                    <div className="gate-editor">
                      <label className="field-group">
                        <span>Gate decision</span>
                        <select
                          onChange={(event) =>
                            setGateEditor({
                              ...gateEditor,
                              status: event.target.value as ReviewGateStatus
                            })
                          }
                          value={gateEditor.status}
                        >
                          <option value="Passed">Passed</option>
                          <option value="Needs review">Needs review</option>
                          <option value="Blocked">Blocked</option>
                        </select>
                      </label>
                      <label className="field-group">
                        <span>Review note</span>
                        <textarea
                          onChange={(event) => setGateEditor({ ...gateEditor, note: event.target.value })}
                          placeholder="Explain the evidence behind this gate decision"
                          value={gateEditor.note}
                        />
                      </label>
                      <button className="button primary align-start" onClick={recordGateDecision} type="button">
                        <Save aria-hidden="true" size={15} />
                        Record gate decision
                      </button>
                    </div>
                  ) : null}
                </article>
              );
            })}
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
        <Panel title="Local decision">
          <div className="approval-panel">
            <label className="field-group">
              <span>
                <UserRound aria-hidden="true" size={16} />
                Reviewer name
              </span>
              <input
                autoComplete="name"
                onChange={(event) => setReviewerName(event.target.value)}
                placeholder="Required for audit entries"
                type="text"
                value={reviewerName}
              />
            </label>

            <div className="recommendation">
              <span>Recommendation</span>
              <p>{issue.recommendation}</p>
            </div>

            <label className="field-group">
              <span>Draft reply</span>
              <textarea
                disabled={isTerminal}
                onChange={(event) => setDraftEdit({ issueId: issue.id, value: event.target.value })}
                value={draftReply}
              />
            </label>
            {!isTerminal ? (
              <label className="field-group">
                <span>Draft change note</span>
                <input
                  onChange={(event) => setDraftNote(event.target.value)}
                  placeholder="Why this edit improves the response"
                  type="text"
                  value={draftNote}
                />
              </label>
            ) : null}

            <div aria-live="polite" className="approval-warning subtle" role="status">
              <AlertTriangle aria-hidden="true" size={17} />
              <span>{message}</span>
            </div>

            {!isTerminal && !canApprove ? (
              <div className="approval-warning">
                <LockKeyhole aria-hidden="true" size={17} />
                <span>
                  Resolve {blockingGates.length} required review {blockingGates.length === 1 ? "gate" : "gates"} before approval.
                </span>
              </div>
            ) : null}

            {!isTerminal ? (
              <div className="button-row">
                <button
                  aria-busy={isDrafting}
                  className="button secondary"
                  disabled={isDrafting}
                  onClick={generateMockDraft}
                  type="button"
                >
                  <RefreshCw aria-hidden="true" size={16} />
                  {isDrafting ? "Drafting…" : "Generate mock draft"}
                </button>
                <button className="button secondary" onClick={recordDraft} type="button">
                  <Save aria-hidden="true" size={16} />
                  Save local draft
                </button>
              </div>
            ) : null}

            <div className="decision-divider" />

            {isTerminal ? (
              <div className="terminal-state">
                <strong>{issue.status} locally</strong>
                <span>Editing is locked until this review is reopened. GitHub remains unchanged.</span>
                <button
                  className="button secondary align-start"
                  onClick={() => setDecisionMode(decisionMode === "reopen" ? null : "reopen")}
                  type="button"
                >
                  <RotateCcw aria-hidden="true" size={16} />
                  Reopen review
                </button>
              </div>
            ) : (
              <div className="button-row">
                <button
                  className="button primary"
                  disabled={!canApprove}
                  onClick={() => setDecisionMode(decisionMode === "approve" ? null : "approve")}
                  type="button"
                >
                  <CheckCircle2 aria-hidden="true" size={16} />
                  Approve locally
                </button>
                <button
                  className="button danger"
                  onClick={() => setDecisionMode(decisionMode === "reject" ? null : "reject")}
                  type="button"
                >
                  <XCircle aria-hidden="true" size={16} />
                  Reject locally
                </button>
              </div>
            )}

            {decisionMode ? (
              <div className="decision-editor">
                <strong>{decisionHeading(decisionMode)}</strong>
                <span>{decisionHelp(decisionMode)}</span>
                <label className="field-group">
                  <span>Decision rationale</span>
                  <textarea
                    autoFocus
                    onChange={(event) => setDecisionReason(event.target.value)}
                    placeholder="Record why this decision is appropriate"
                    value={decisionReason}
                  />
                </label>
                <div className="button-row">
                  <button className="button secondary" onClick={() => setDecisionMode(null)} type="button">
                    Cancel
                  </button>
                  <button
                    className={decisionMode === "reject" ? "button danger" : "button primary"}
                    onClick={recordDecision}
                    type="button"
                  >
                    Record {decisionMode === "reopen" ? "reopen" : decisionMode}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </Panel>

        <Panel title="Review confidence">
          <div className="stack-sm">
            <ProgressBar
              label="Model confidence"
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
                <span>Every change is recorded in this browser only.</span>
              </div>
            </div>
          </div>
        </Panel>

        <Panel title="Audit trail">
          <div className="audit-list">
            {issue.auditTrail.map((entry, index) => (
              <article key={`${entry.time}-${entry.action}-${index}`}>
                <time dateTime={isIsoTime(entry.time) ? entry.time : undefined}>{formatAuditTime(entry)}</time>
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

function decisionHeading(mode: DecisionMode) {
  if (mode === "approve") return "Confirm local approval";
  if (mode === "reject") return "Confirm local rejection";
  return "Confirm review reopen";
}

function decisionHelp(mode: DecisionMode) {
  if (mode === "approve") return "This locks the local draft as approved; it does not post it.";
  if (mode === "reject") return "This locks the local draft as rejected; it does not close the issue.";
  return "This unlocks the local draft and gates for further review.";
}

function formatAuditTime(entry: AuditEntry) {
  if (!isIsoTime(entry.time)) return entry.time;

  return new Intl.DateTimeFormat(undefined, {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "short"
  }).format(new Date(entry.time));
}

function isIsoTime(value: string) {
  return /^\d{4}-\d{2}-\d{2}T/.test(value);
}
