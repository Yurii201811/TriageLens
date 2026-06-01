export type RiskLevel = "Low" | "Medium" | "High";

export type IssueStatus =
  | "Needs review"
  | "Draft ready"
  | "Approved"
  | "Rejected";

export type IssueSignal = {
  label: string;
  value: string;
  tone: "neutral" | "success" | "warning" | "danger";
};

export type TimelineEvent = {
  time: string;
  title: string;
  body: string;
};

export type TriageIssue = {
  id: string;
  number: number;
  repo: string;
  title: string;
  author: string;
  createdAt: string;
  status: IssueStatus;
  risk: RiskLevel;
  severity: "S1" | "S2" | "S3" | "S4";
  confidence: number;
  owner: string;
  labels: string[];
  summary: string;
  evidence: string[];
  recommendation: string;
  draftReply: string;
  signals: IssueSignal[];
  timeline: TimelineEvent[];
};

export type EvalRun = {
  id: string;
  name: string;
  status: "Passing" | "Watching" | "Failing";
  score: number;
  sampleSize: number;
  lastRun: string;
  scope: string;
};

export type ProviderStatus = {
  name: string;
  mode: "Mock" | "External disabled";
  latency: string;
  safety: string;
  configured: boolean;
};
