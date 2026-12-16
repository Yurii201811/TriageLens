"use client";

import { ReviewLink, useUnsavedReview } from "@/components/review-navigation";
import {
  AlertTriangle,
  ArrowRight,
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
import { useEffect, useRef, useState } from "react";
import { useQueue } from "@/components/queue-search";
import { nextOpenIssue, queueHref } from "@/lib/queue";
import { isMockDraft, type DecisionMode } from "@/lib/review-actions";
import { useReviewWorkspace } from "@/components/review-workspace-provider";
import { Panel, ProgressBar, RiskBadge, StatusBadge } from "@/components/ui";
import { isApprovalReady, isTerminalReview, reviewGateScore, reviewGateTone, summarizeReviewGates } from "@/lib/review-gates";
import type { AuditEntry, ReviewGate, ReviewGateStatus, TriageIssue } from "@/lib/types";

type GateEditor = {
  issue: TriageIssue;
  label: string;
  note: string;
  status: ReviewGateStatus;
};

type Decision = {
  issue: TriageIssue;
  reviewer: string;
  mode: DecisionMode;
  reason: string;
};

export function IssueDetailView({ issueId }: { issueId: string }) {
  const { issues, rows, options } = useQueue();
  const issue = issues.find((item) => item.id === issueId);
  if (!issue) return null;
  const next = nextOpenIssue(rows, issue.id);

  return (
    <div className="stack">
      <nav className="review-navigation" aria-label="Issue navigation">
        <ReviewLink className="text-link" href={queueHref(options)}>Back to queue</ReviewLink>
        <a className="text-link jump-to-decision" href="#local-decision">Local decision</a>
        {next && (
          <ReviewLink className="text-link" href={queueHref(options, `/issues/${next.id}`)}>
            Next open · #{next.number} <ArrowRight aria-hidden="true" size={15} />
          </ReviewLink>
        )}
      </nav>
      <ReviewEditor issue={issue} key={issue.id} />
    </div>
  );
}

function ReviewEditor({ issue }: { issue: TriageIssue }) {
  const { recordReview, reviewerName, setReviewerName, persistence } = useReviewWorkspace();
  const [draftEdit, setDraftEdit] = useState<{ original: string; value: string } | null>(null);
  const [draftNote, setDraftNote] = useState("");
  const [gateEditor, setGateEditor] = useState<GateEditor | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [message, setMessage] = useState("No GitHub action can be performed from this review.");
  const [isDrafting, setIsDrafting] = useState(false);
  const [replacement, setReplacement] = useState<{
    issue: TriageIssue;
    reviewer: string;
    response: { draft: string };
  } | null>(null);
  const request = useRef<AbortController | null>(null);
  const isTerminal = isTerminalReview(issue);
  const draftReply = draftEdit?.value ?? issue.draftReply;
  const dirty = draftReply !== issue.draftReply;
  const draftConflict = dirty && draftEdit?.original !== issue.draftReply;
  const gateSummary = summarizeReviewGates(issue.reviewGates);
  const decisionMode = decision?.mode;
  const staleDecision = decision && (decision.issue !== issue || decision.reviewer !== reviewerName);
  const editing = dirty || Boolean(draftNote.trim()) || Boolean(gateEditor) || isDrafting || Boolean(replacement);
  const editorLocked = isDrafting || Boolean(decision) || Boolean(replacement);
  const canDecide = !editing && persistence !== "loading" && Boolean(reviewerName.trim());
  const canStartDecision = canDecide && !decision;

  useUnsavedReview(dirty || Boolean(draftNote.trim() || gateEditor?.note.trim() || decision?.reason.trim()));
  useEffect(() => () => request.current?.abort(), []);

  function discardDraft() {
    setDraftEdit(null);
    setDraftNote("");
  }

  async function generateMockDraft() {
    const controller = new AbortController();
    request.current = controller;
    setIsDrafting(true);
    setMessage("Requesting a mock draft. GitHub remains unchanged.");
    try {
      const response = await fetch("/api/provider/draft", {
        body: JSON.stringify({ issueId: issue.id, provider: "mock" }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
        signal: controller.signal
      });
      if (!response.ok) throw new Error("Draft unavailable");
      const payload: unknown = await response.json();
      if (controller.signal.aborted) return;
      if (!isMockDraft(payload, issue.id)) throw new Error("Unexpected draft response");
      if (payload.draft !== issue.draftReply) {
        setReplacement({ issue, reviewer: reviewerName, response: payload });
        setMessage("Review the proposed reply before replacing your saved draft.");
      } else {
        applyMockReply(issue, reviewerName, payload);
      }
    } catch {
      if (!controller.signal.aborted) setMessage("Mock draft failed. The saved draft is unchanged.");
    } finally {
      setIsDrafting(false);
    }
  }

  function applyMockReply(expected: TriageIssue, reviewer: string, response: unknown) {
    const result = recordReview(expected, reviewer, { type: "mock", response });
    setMessage(result.ok ? "Mock draft refreshed locally. Human approval is still required." : result.error);
    setReplacement(null);
    if (result.ok) discardDraft();
  }

  function recordGateDecision() {
    if (!gateEditor) return;
    const { label, status, note } = gateEditor;
    const result = recordReview(gateEditor.issue, reviewerName, { type: "gate", label, status, note });
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    setGateEditor(null);
    setMessage(`${label} recorded in the local audit trail.`);
  }

  function recordDraft() {
    if (draftConflict) return;
    const result = recordReview(issue, reviewerName, { type: "save", draft: draftReply, note: draftNote });
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    discardDraft();
    setMessage("Draft updated in the local ledger with your review note.");
  }

  function beginDecision(mode: DecisionMode) {
    if (canStartDecision) setDecision({ issue, reviewer: reviewerName, mode, reason: "" });
  }

  function recordDecision() {
    if (!decision || editing) return;
    const result = recordReview(decision.issue, decision.reviewer, { type: decision.mode, note: decision.reason });
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    const label = decision.mode === "approve" ? "Approval" : decision.mode === "reject" ? "Rejection" : "Reopen decision";
    setDecision(null);
    setMessage(`${label} recorded locally. GitHub remains unchanged.`);
  }

  return (
    <div className="detail-grid">
      <Panel className="span-7">
        <div className="issue-detail-head">
          <div>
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
              {gateSummary.ready ? "All required gates passed" : `${gateSummary.open} open`}
            </span>
          </div>
          <div className="gate-list">
            {issue.reviewGates.map((gate) => {
              const isEditing = !isTerminal && gateEditor?.label === gate.label;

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
                        aria-label={`${isEditing ? "Close" : "Review gate"} · ${gate.label}`}
                        disabled={editorLocked || Boolean(gateEditor && !isEditing)}
                        className="button secondary gate-edit-button"
                        onClick={() =>
                          setGateEditor(
                            isEditing
                              ? null
                              : { issue, label: gate.label, note: "", status: gate.status }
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
                      {gateEditor.issue !== issue ? (
                        <span role="alert">The review changed. Copy your note before closing this gate, then check the latest evidence.</span>
                      ) : !reviewerName.trim() ? (
                        <a className="text-link" href="#reviewer">Add your reviewer name to continue</a>
                      ) : null}
                      <button
                        className="button primary align-start"
                        disabled={!reviewerName.trim() || !gateEditor.note.trim() || gateEditor.status === gate.status || gateEditor.issue !== issue}
                        onClick={recordGateDecision}
                        type="button"
                      >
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

      <aside className="detail-side" id="local-decision">
        <Panel title="Local decision">
          <div className="approval-panel">
            <label className="field-group">
              <span>
                <UserRound aria-hidden="true" size={16} />
                Reviewer name
              </span>
              <input
                autoComplete="name"
                aria-describedby={!reviewerName.trim() ? "reviewer-help" : undefined}
                aria-label="Reviewer name"
                id="reviewer"
                disabled={editorLocked || persistence === "loading"}
                onChange={(event) => setReviewerName(event.target.value)}
                placeholder="Required for audit entries"
                type="text"
                value={reviewerName}
              />
              {!reviewerName.trim() && <small id="reviewer-help">Add a name to record gates, drafts, and decisions.</small>}
            </label>

            <div className="recommendation">
              <span>Recommendation</span>
              <p>{issue.recommendation}</p>
            </div>

            <label className="field-group">
              <span>Draft reply</span>
              <textarea
                disabled={isTerminal || editorLocked}
                onChange={(event) => {
                  const value = event.target.value;
                  setDraftEdit(value === issue.draftReply ? null : { original: draftEdit?.original ?? issue.draftReply, value });
                }}
                value={isTerminal ? issue.draftReply : draftReply}
              />
            </label>
            {!isTerminal ? (
              <label className="field-group">
                <span>Draft change note</span>
                <input
                  disabled={editorLocked}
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

            {replacement && (
              <div className="inline-confirmation">
                <strong>Replace your saved reply with this mock draft?</strong>
                <p className="draft-comparison">{replacement.response.draft}</p>
                <div className="button-row">
                  <button
                    className="button secondary"
                    onClick={() => {
                      setReplacement(null);
                      setMessage("Saved reply kept.");
                    }}
                    type="button"
                  >
                    Keep saved reply
                  </button>
                  {replacement.issue === issue && replacement.reviewer === reviewerName ? (
                    <button
                      className="button primary"
                      onClick={() => applyMockReply(replacement.issue, replacement.reviewer, replacement.response)}
                      type="button"
                    >
                      Replace saved reply
                    </button>
                  ) : <span role="alert">The review changed. Request a new draft to continue.</span>}
                </div>
              </div>
            )}
            {(dirty || draftNote.trim()) && (
              <div className="inline-confirmation">
                <strong>{draftConflict || isTerminal ? "The saved review changed" : "Unsaved draft changes"}</strong>
                <span>
                  {isTerminal
                    ? "The review is locked. Copy any text you want to keep before discarding your edits."
                    : draftConflict
                      ? "Copy your edits before discarding them. The current saved reply is shown below."
                      : "Save or discard your edits before deciding, refreshing, or leaving this review."}
                </span>
                {isTerminal && dirty && <UnsavedText label="Unsaved reply" value={draftReply} />}
                {isTerminal && draftNote.trim() && <UnsavedText label="Unsaved draft change note" value={draftNote} />}
                {draftConflict && !isTerminal && (
                  <p className="draft-comparison">{issue.draftReply}</p>
                )}
                <button className="button secondary align-start" onClick={discardDraft} type="button">
                  Discard edits
                </button>
              </div>
            )}
            {!isTerminal && gateSummary.open > 0 ? (
              <div className="approval-warning">
                <LockKeyhole aria-hidden="true" size={17} />
                <span>
                  Resolve {gateSummary.open} required review {gateSummary.open === 1 ? "gate" : "gates"} before approval.
                </span>
              </div>
            ) : null}

            {!isTerminal ? (
              <div className="button-row">
                <button
                  aria-busy={isDrafting}
                  className="button secondary"
                  disabled={!canStartDecision}
                  onClick={generateMockDraft}
                  type="button"
                >
                  <RefreshCw aria-hidden="true" size={16} />
                  {isDrafting ? "Drafting…" : "Generate mock draft"}
                </button>
                <button
                  className="button secondary"
                  disabled={!dirty || draftConflict || !draftReply.trim() || !draftNote.trim()
                    || !reviewerName.trim() || Boolean(gateEditor)}
                  onClick={recordDraft}
                  type="button"
                >
                  <Save aria-hidden="true" size={16} />
                  Save local draft
                </button>
              </div>
            ) : null}

            <div className="decision-divider" />

            {gateEditor && isTerminal && gateEditor.note.trim() ? (
              <div className="inline-confirmation" role="alert">
                <strong>This gate is now locked</strong>
                <span>Copy your note before discarding it. The saved review is unchanged.</span>
                <UnsavedText label={`Unsaved gate note · ${gateEditor.label}`} value={gateEditor.note} />
                <button className="button secondary align-start" onClick={() => setGateEditor(null)} type="button">
                  Discard gate note
                </button>
              </div>
            ) : gateEditor && (
              <div className="approval-warning" role="status">
                <span>Finish or close the open gate review before recording a decision.</span>
                <button className="button secondary" onClick={() => setGateEditor(null)} type="button">Close gate</button>
              </div>
            )}
            {isTerminal ? (
              <div className="terminal-state">
                <strong>{issue.status} locally</strong>
                <span>Editing is locked until this review is reopened. GitHub remains unchanged.</span>
                <button
                  className="button secondary align-start"
                  disabled={!canStartDecision}
                  onClick={() => beginDecision("reopen")}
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
                  disabled={!canStartDecision || !isApprovalReady(issue)}
                  onClick={() => beginDecision("approve")}
                  type="button"
                >
                  <CheckCircle2 aria-hidden="true" size={16} />
                  Approve locally
                </button>
                <button
                  className="button danger"
                  disabled={!canStartDecision}
                  onClick={() => beginDecision("reject")}
                  type="button"
                >
                  <XCircle aria-hidden="true" size={16} />
                  Reject locally
                </button>
              </div>
            )}

            {staleDecision ? (
              <div className="inline-confirmation" role="alert">
                <strong>The review or reviewer changed. Check the latest details before deciding.</strong>
                {decision.reason.trim() && (
                  <>
                    <span>Copy your rationale before discarding it. Start a new decision after checking the updated review.</span>
                    <UnsavedText label="Unsaved decision rationale" value={decision.reason} />
                  </>
                )}
                <button className="button secondary" onClick={() => setDecision(null)} type="button">
                  {decision.reason.trim() ? "Discard rationale" : "Dismiss"}
                </button>
              </div>
            ) : decision && decisionMode ? (
              <div className="decision-editor">
                <strong>{decisionHeading(decisionMode)}</strong>
                <span>{decisionHelp(decisionMode)}</span>
                <label className="field-group">
                  <span>Decision rationale</span>
                  <textarea
                    autoFocus
                    onChange={(event) => setDecision({ ...decision, reason: event.target.value })}
                    placeholder="Record why this decision is appropriate"
                    value={decision.reason}
                  />
                </label>
                <div className="button-row">
                  <button className="button secondary" onClick={() => setDecision(null)} type="button">
                    Cancel
                  </button>
                  <button
                    className={decisionMode === "reject" ? "button danger" : "button primary"}
                    disabled={!decision.reason.trim() || !canDecide}
                    onClick={recordDecision}
                    type="button"
                  >
                    {decisionMode === "approve" ? "Confirm approval" : decisionMode === "reject" ? "Confirm rejection" : "Confirm reopen"}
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

function UnsavedText({ label, value }: { label: string; value: string }) {
  return (
    <label className="field-group">
      <span>{label}</span>
      <textarea readOnly rows={3} value={value} />
    </label>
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
  if (mode === "approve") return "This locks the draft as approved. The reply stays local.";
  if (mode === "reject") return "This locks the draft as rejected. The GitHub issue stays open.";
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
  return /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));
}
