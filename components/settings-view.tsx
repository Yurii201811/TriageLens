"use client";

import { CheckCircle2, LockKeyhole, RotateCcw, ShieldCheck, UserRound } from "lucide-react";
import { useState } from "react";
import type { ProviderStatus } from "@/lib/types";
import { useReviewWorkspace } from "@/components/review-workspace-provider";
import { Panel } from "@/components/ui";

export function SettingsView({ providers }: { providers: ProviderStatus[] }) {
  const { resetWorkspace, reviewerName, setReviewerName } = useReviewWorkspace();
  const [resetArmed, setResetArmed] = useState(false);
  const [resetMessage, setResetMessage] = useState("Local review data is stored in this browser only.");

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

      <Panel className="span-5" title="Demo data">
        <div className="settings-controls">
          <p className="settings-copy">Reset restores the four seeded issues and removes review changes saved by TriageLens in this browser.</p>
          <div aria-live="polite" className="settings-status" role="status">
            {resetMessage}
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
                    resetWorkspace();
                    setResetArmed(false);
                    setResetMessage("Local demo data reset to the v0.2 seed.");
                  }}
                  type="button"
                >
                  <RotateCcw aria-hidden="true" size={16} />
                  Reset local data
                </button>
              </div>
            </div>
          ) : (
            <button className="button secondary align-start" onClick={() => setResetArmed(true)} type="button">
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
