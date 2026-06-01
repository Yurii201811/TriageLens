import { AlertTriangle, CheckCircle2, Clock3, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import type { IssueStatus, RiskLevel } from "@/lib/types";

export function Panel({
  children,
  className = "",
  title,
  action
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  action?: ReactNode;
}) {
  return (
    <section className={`panel ${className}`.trim()}>
      {(title || action) && (
        <div className="panel-header">
          {title ? <h2>{title}</h2> : <span />}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function MetricTile({
  label,
  value,
  tone = "neutral",
  detail
}: {
  label: string;
  value: string | number;
  tone?: "neutral" | "success" | "warning" | "danger";
  detail?: string;
}) {
  return (
    <div className={`metric-tile ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {detail ? <small>{detail}</small> : null}
    </div>
  );
}

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  const tone = risk === "High" ? "danger" : risk === "Medium" ? "warning" : "success";
  return <span className={`status-chip ${tone}`}>Risk: {risk}</span>;
}

export function StatusBadge({ status }: { status: IssueStatus }) {
  const icon =
    status === "Approved" ? (
      <CheckCircle2 aria-hidden="true" size={14} />
    ) : status === "Rejected" ? (
      <XCircle aria-hidden="true" size={14} />
    ) : status === "Draft ready" ? (
      <Clock3 aria-hidden="true" size={14} />
    ) : (
      <AlertTriangle aria-hidden="true" size={14} />
    );
  const tone =
    status === "Approved"
      ? "success"
      : status === "Rejected"
        ? "danger"
        : status === "Draft ready"
          ? "warning"
          : "neutral";

  return (
    <span className={`status-chip ${tone}`}>
      {icon}
      {status}
    </span>
  );
}

export function ProgressBar({
  value,
  label,
  tone = "success"
}: {
  value: number;
  label: string;
  tone?: "success" | "warning" | "danger";
}) {
  return (
    <div className="progress-wrap" aria-label={`${label}: ${value}%`}>
      <div className="progress-meta">
        <span>{label}</span>
        <strong>{value}%</strong>
      </div>
      <div className="progress-track">
        <span className={tone} style={{ width: `${Math.max(0, Math.min(value, 100))}%` }} />
      </div>
    </div>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="empty-state">
      <strong>{title}</strong>
      <p>{body}</p>
    </div>
  );
}
