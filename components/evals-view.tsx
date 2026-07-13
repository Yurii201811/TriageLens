"use client";

import { Play, ShieldCheck } from "lucide-react";
import { useState } from "react";
import type { EvalRun } from "@/lib/types";
import { MetricTile, Panel, ProgressBar } from "@/components/ui";

export function EvalsView({ evals }: { evals: EvalRun[] }) {
  const [lastRun, setLastRun] = useState("Waiting");
  const [isRunning, setIsRunning] = useState(false);
  const average = Math.round(
    evals.reduce((total, evalRun) => total + evalRun.score, 0) / evals.length
  );

  return (
    <div className="dashboard-grid">
      <div className="metrics-grid span-12">
        <MetricTile label="Average score" value={`${average}%`} tone="success" />
        <MetricTile label="Eval suites" value={evals.length} />
        <MetricTile
          label="Safety gate"
          value="On"
          tone="success"
          detail="Draft-only policy"
        />
        <MetricTile
          label="Last run"
          live="polite"
          value={lastRun}
          tone={lastRun === "Waiting" ? "neutral" : "success"}
        />
      </div>

      <Panel
        className="span-8"
        title="Eval runs"
        action={
          <button
            aria-busy={isRunning}
            className="button secondary"
            disabled={isRunning}
            onClick={async () => {
              setIsRunning(true);
              setLastRun("Running…");
              await new Promise((resolve) => window.setTimeout(resolve, 450));
              setLastRun("Just now");
              setIsRunning(false);
            }}
            type="button"
          >
            <Play aria-hidden="true" size={15} />
            {isRunning ? "Running…" : "Run eval"}
          </button>
        }
      >
        <div className="eval-list">
          {evals.map((evalRun) => (
            <article className="eval-row" key={evalRun.id}>
              <div>
                <strong>{evalRun.name}</strong>
                <p>{evalRun.scope}</p>
              </div>
              <div className="eval-score">
                <span>{evalRun.status}</span>
                <ProgressBar
                  label={`${evalRun.sampleSize} samples`}
                  tone={evalRun.status === "Passing" ? "success" : "warning"}
                  value={evalRun.score}
                />
              </div>
            </article>
          ))}
        </div>
      </Panel>

      <Panel className="span-4" title="Approval boundary">
        <div className="safety-stack">
          <div className="safety-line">
            <ShieldCheck aria-hidden="true" size={18} />
            <div>
              <strong>No automatic action</strong>
              <span>Evals guard draft behavior.</span>
            </div>
          </div>
          <div className="policy-list">
            <span>Labels: approval required</span>
            <span>Comments: approval required</span>
            <span>Closures: approval required</span>
          </div>
        </div>
      </Panel>
    </div>
  );
}
