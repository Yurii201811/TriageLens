"use client";

import { CheckCircle2, LockKeyhole, ShieldCheck } from "lucide-react";
import { useState } from "react";
import type { ProviderStatus } from "@/lib/types";
import { Panel } from "@/components/ui";

export function SettingsView({ providers }: { providers: ProviderStatus[] }) {
  const [strictMode, setStrictMode] = useState(true);
  const [allowExternal, setAllowExternal] = useState(false);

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
              <small>No automatic GitHub action</small>
            </span>
            <input checked={strictMode} onChange={(event) => setStrictMode(event.target.checked)} type="checkbox" />
          </label>
          <label className="toggle-row">
            <span>
              <strong>External providers</strong>
              <small>Disabled in this slice</small>
            </span>
            <input checked={allowExternal} onChange={(event) => setAllowExternal(event.target.checked)} type="checkbox" />
          </label>
          {allowExternal ? (
            <div className="approval-warning">
              <LockKeyhole aria-hidden="true" size={17} />
              <span>External providers require credentials and eval gates before use.</span>
            </div>
          ) : (
            <div className="approval-success">
              <ShieldCheck aria-hidden="true" size={17} />
              <span>Provider: Mock</span>
            </div>
          )}
        </div>
      </Panel>

      <Panel className="span-12" title="Webhook posture">
        <div className="posture-grid">
          <div>
            <CheckCircle2 aria-hidden="true" size={18} />
            <strong>Webhook verified</strong>
            <span>Signature validation is implemented for production intake.</span>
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
