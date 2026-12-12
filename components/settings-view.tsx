"use client";

import { CheckCircle2, Download, LockKeyhole, RotateCcw, ShieldCheck, UserRound } from "lucide-react";
import { useState } from "react";
import type { ProviderStatus } from "@/lib/types";
import { useReviewWorkspace } from "@/components/review-workspace-provider";
import { useQueueSearch } from "@/components/queue-search";
import { Panel } from "@/components/ui";

export function SettingsView({ providers }: { providers: ProviderStatus[] }) {
  const { resetWorkspace, reviewerName, setReviewerName, workspace, persistence } = useReviewWorkspace();
  const [, setQuery] = useQueueSearch();
  const [resetArmed, setResetArmed] = useState(false);
  const [resetMessage, setResetMessage] = useState("");

  function downloadLedger() {
    const data = new Blob([JSON.stringify(workspace, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(data);
    const link = document.createElement("a");
    link.href = url;
    link.download = `triagelens-ledger-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="settings-grid">
      <Panel className="span-7" title="Provider safety">
        <div className="provider-list">
          {providers.map((provider) => (
            <article className="provider-row" key={provider.name}>
              <div>
                <strong>{provider.name}</strong>
                <span>{provider.safety}</span>
              </div>
              <div className="provider-meta">
                <span className={provider.configured ? "status-chip success" : "status-chip neutral"}>
                  {provider.mode}
                </span>
                <span>{provider.latency}</span>
              </div>
            </article>
          ))}
        </div>
      </Panel>

      <Panel className="span-5" title="Controls">
        <div className="settings-controls">
          <label className="toggle-row">
            <span>
              <strong>Approval required</strong>
              <small>Locked for this local-first slice</small>
            </span>
            <input checked disabled readOnly type="checkbox" />
          </label>
          <label className="toggle-row">
            <span>
              <strong>External providers</strong>
              <small>Unavailable until credentials and eval gates are configured</small>
            </span>
            <input aria-describedby="external-provider-status" checked={false} disabled readOnly type="checkbox" />
          </label>
          <div className="approval-success" id="external-provider-status" role="status">
            <ShieldCheck aria-hidden="true" size={17} />
            <span>Mock mode is the only active provider path.</span>
          </div>
        </div>
      </Panel>

      <Panel className="span-7" title="Reviewer profile">
        <div className="settings-controls">
          <label className="field-group" htmlFor="reviewer-name-setting">
            <span>
              <UserRound aria-hidden="true" size={16} />
              Reviewer name
            </span>
            <input
              autoComplete="name"
              disabled={persistence === "loading"}
              id="reviewer-name-setting"
              onChange={(event) => setReviewerName(event.target.value)}
              placeholder="Your name"
              type="text"
              value={reviewerName}
            />
            <small>Required for gate, draft, and decision audit entries.</small>
          </label>
          <div className={reviewerName.trim() ? "approval-success" : "approval-warning"} role="status">
            {reviewerName.trim() ? (
              <CheckCircle2 aria-hidden="true" size={17} />
            ) : (
              <LockKeyhole aria-hidden="true" size={17} />
            )}
            <span>{reviewerName.trim() ? `Decisions will be attributed to ${reviewerName.trim()}.` : "Add a reviewer name to unlock local decisions."}</span>
          </div>
        </div>
      </Panel>

      <Panel className="span-5" title="Local review data">
        <div className="settings-controls">
          <p className="settings-copy">
            Download the current ledger as JSON. It includes reviewer names, saved drafts, decisions, and audit notes.
          </p>
          <button className="button secondary align-start" disabled={persistence === "loading"} onClick={downloadLedger} type="button">
            <Download aria-hidden="true" size={16} /> Download ledger
          </button>
          <div className="decision-divider" />
          <p className="settings-copy">Reset removes the reviewer profile and all local changes, then restores the demo issues.</p>
          <div aria-live="polite" className="settings-status" role="status">
            {resetMessage || (persistence === "local" ? "Changes are saved in this browser." : "")}
          </div>
          {resetArmed ? (
            <div className="inline-confirmation">
              <strong>Reset this browser’s local review ledger?</strong>
              <span>GitHub and external services are not affected.</span>
              <div className="button-row">
                <button className="button secondary" onClick={() => setResetArmed(false)} type="button">
                  Cancel
                </button>
                <button
                  className="button danger"
                  onClick={() => {
                    const result = resetWorkspace();
                    setResetArmed(false);
                    if (result.ok) setQuery("");
                    setResetMessage(result.ok ? "Demo issues restored. Local review data cleared." : result.error);
                  }}
                  type="button"
                >
                  <RotateCcw aria-hidden="true" size={16} />
                  Reset local data
                </button>
              </div>
            </div>
          ) : (
            <button className="button secondary align-start" disabled={persistence === "loading"} onClick={() => setResetArmed(true)} type="button">
              <RotateCcw aria-hidden="true" size={16} />
              Reset demo data
            </button>
          )}
        </div>
      </Panel>

      <Panel className="span-12" title="Webhook posture">
        <div className="posture-grid">
          <div>
            <CheckCircle2 aria-hidden="true" size={18} />
            <strong>Signature check ready</strong>
            <span>Signed production intake is verified before queueing.</span>
          </div>
          <div>
            <LockKeyhole aria-hidden="true" size={18} />
            <strong>Secrets stay server-side</strong>
            <span>No client bundle reads provider or webhook secrets.</span>
          </div>
          <div>
            <ShieldCheck aria-hidden="true" size={18} />
            <strong>Draft only</strong>
            <span>API stubs never write labels, comments, or issue state.</span>
          </div>
        </div>
      </Panel>
    </div>
  );
}
