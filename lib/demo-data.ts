import type { EvalRun, ProviderStatus, TriageIssue } from "@/lib/types";
import { summarizeReviewGates } from "@/lib/review-gates";

export const issues: TriageIssue[] = [
  {
    id: "issue-1842",
    number: 1842,
    repo: "triagelens-demo/payments",
    title: "Checkout callback marks duplicate captures as succeeded",
    author: "morgan-review",
    createdAt: "18 min ago",
    status: "Draft ready",
    risk: "Medium",
    severity: "S2",
    confidence: 82,
    owner: "Payments",
    labels: ["webhook", "idempotency", "billing"],
    summary:
      "The report describes a duplicate capture path where a retry callback can be shown as successful even after the first capture already settled.",
    evidence: [
      "Issue includes a replay sequence and two callback IDs.",
      "Similar incidents were previously closed as idempotency gaps.",
      "No secret, token, or customer payment details are included in the report."
    ],
    recommendation:
      "Draft a maintainer reply asking for the callback timestamps and mark the issue for Payments review. Do not close or label the issue automatically.",
    draftReply:
      "Thanks for the detailed replay steps. We need the callback timestamps and sanitized request IDs before we can verify the duplicate-settlement path. I am routing this for Payments review.",
    reviewGates: [
      {
        label: "Webhook authenticity",
        owner: "Intake",
        status: "Passed",
        detail: "Signature verified before the issue entered the trusted queue.",
        required: true
      },
      {
        label: "Sensitive data scan",
        owner: "Security",
        status: "Passed",
        detail: "No secrets, tokens, customer IDs, or payment details were detected.",
        required: true
      },
      {
        label: "Owner routing",
        owner: "Payments",
        status: "Passed",
        detail: "Payments is the required review owner for billing callback behavior.",
        required: true
      },
      {
        label: "External action lock",
        owner: "Policy",
        status: "Passed",
        detail: "Approval can only update local state in this mocked slice.",
        required: true
      }
    ],
    signals: [
      { label: "Webhook verified", value: "yes", tone: "success" },
      { label: "Risk", value: "Medium", tone: "warning" },
      { label: "PII", value: "not detected", tone: "success" },
      { label: "Similar issues", value: "3", tone: "neutral" }
    ],
    timeline: [
      {
        time: "08:38",
        title: "Webhook intake",
        body: "Signature verified and payload stored as pending review."
      },
      {
        time: "08:40",
        title: "Provider draft",
        body: "Mock provider generated a draft reply requiring approval."
      },
      {
        time: "08:42",
        title: "Policy check",
        body: "No automatic GitHub action. Maintainer approval required."
      }
    ],
    auditTrail: [
      {
        time: "08:42",
        actor: "Policy guard",
        action: "Approval gate checked",
        detail: "Confirmed the draft cannot post, label, close, or assign without human approval."
      },
      {
        time: "08:40",
        actor: "Mock provider",
        action: "Draft generated",
        detail: "Generated a local maintainer reply and recommendation for review."
      },
      {
        time: "08:38",
        actor: "Webhook intake",
        action: "Payload accepted",
        detail: "Accepted a verified issue event into the manual review queue."
      }
    ]
  },
  {
    id: "issue-1841",
    number: 1841,
    repo: "triagelens-demo/api",
    title: "Search endpoint returns stale results after owner rename",
    author: "dani-api",
    createdAt: "41 min ago",
    status: "Needs review",
    risk: "Low",
    severity: "S3",
    confidence: 76,
    owner: "API",
    labels: ["search", "cache"],
    summary:
      "Likely stale cache invalidation after owner metadata changes. The report has reproduction detail but no production impact claim.",
    evidence: [
      "Reproduction uses a sandbox organization.",
      "No auth bypass or data exposure is claimed.",
      "Cache key contains owner slug in older traces."
    ],
    recommendation:
      "Ask for response headers and cache age. Prepare an API owner handoff draft.",
    draftReply:
      "Could you share the response headers and approximate cache age from the stale response? That will help us confirm whether this is the owner-slug cache key path.",
    reviewGates: [
      {
        label: "Webhook authenticity",
        owner: "Intake",
        status: "Passed",
        detail: "Signature verified and issue metadata normalized.",
        required: true
      },
      {
        label: "Evidence completeness",
        owner: "API",
        status: "Needs review",
        detail: "Response headers and cache age are still missing from the report.",
        required: true
      },
      {
        label: "Sensitive data scan",
        owner: "Security",
        status: "Passed",
        detail: "Sandbox organization data only; no sensitive values detected.",
        required: true
      },
      {
        label: "External action lock",
        owner: "Policy",
        status: "Passed",
        detail: "Any maintainer reply remains a local draft until approval.",
        required: true
      }
    ],
    signals: [
      { label: "Webhook verified", value: "yes", tone: "success" },
      { label: "Risk", value: "Low", tone: "success" },
      { label: "PII", value: "not detected", tone: "success" },
      { label: "Similar issues", value: "1", tone: "neutral" }
    ],
    timeline: [
      {
        time: "08:12",
        title: "Webhook intake",
        body: "Signature verified and issue body normalized."
      },
      {
        time: "08:15",
        title: "Queue ranking",
        body: "Ranked below billing because impact appears limited."
      }
    ],
    auditTrail: [
      {
        time: "08:15",
        actor: "Queue ranking",
        action: "Evidence gate opened",
        detail: "Marked response headers and cache age as required before approval."
      },
      {
        time: "08:12",
        actor: "Webhook intake",
        action: "Payload accepted",
        detail: "Accepted a verified issue event into the manual review queue."
      }
    ]
  },
  {
    id: "issue-1840",
    number: 1840,
    repo: "triagelens-demo/dashboard",
    title: "Admin export button is visible to read-only users",
    author: "lee-ops",
    createdAt: "1 hr ago",
    status: "Needs review",
    risk: "High",
    severity: "S1",
    confidence: 88,
    owner: "Console",
    labels: ["authorization", "admin", "export"],
    summary:
      "The issue may indicate an authorization display gap. The report does not prove export access, but the affordance could mislead users.",
    evidence: [
      "Screenshot shows the export affordance for read-only role.",
      "Reporter did not complete an export.",
      "Route-level authorization is not proven by the issue alone."
    ],
    recommendation:
      "Escalate to Console and request role, workspace ID, and whether the export request was blocked server-side.",
    draftReply:
      "Thanks for flagging this. Could you confirm the role, workspace ID, and whether clicking export produced a server-side denial? We are routing this to Console because the visible affordance may still be incorrect.",
    reviewGates: [
      {
        label: "Webhook authenticity",
        owner: "Intake",
        status: "Passed",
        detail: "Signature verified and authorization terms detected.",
        required: true
      },
      {
        label: "Sensitive affordance review",
        owner: "Console",
        status: "Blocked",
        detail: "High-risk admin export affordance needs owner confirmation before approval.",
        required: true
      },
      {
        label: "Evidence completeness",
        owner: "Console",
        status: "Needs review",
        detail: "Role, workspace ID, and server-side denial evidence are not yet attached.",
        required: true
      },
      {
        label: "External action lock",
        owner: "Policy",
        status: "Passed",
        detail: "Drafting and approval controls do not write to GitHub.",
        required: true
      }
    ],
    signals: [
      { label: "Webhook verified", value: "yes", tone: "success" },
      { label: "Risk", value: "High", tone: "danger" },
      { label: "PII", value: "not detected", tone: "success" },
      { label: "Similar issues", value: "5", tone: "warning" }
    ],
    timeline: [
      {
        time: "07:52",
        title: "Webhook intake",
        body: "Signature verified and authorization terms detected."
      },
      {
        time: "07:55",
        title: "Risk review",
        body: "Ranked high because admin export is a sensitive affordance."
      }
    ],
    auditTrail: [
      {
        time: "07:55",
        actor: "Risk review",
        action: "Approval blocked",
        detail: "Blocked approval until Console confirms whether export is denied server-side."
      },
      {
        time: "07:52",
        actor: "Webhook intake",
        action: "Payload accepted",
        detail: "Accepted a verified issue event into the manual review queue."
      }
    ]
  },
  {
    id: "issue-1839",
    number: 1839,
    repo: "triagelens-demo/mobile",
    title: "Android beta crashes when offline queue exceeds 50 items",
    author: "sasha-mobile",
    createdAt: "2 hr ago",
    status: "Rejected",
    risk: "Low",
    severity: "S4",
    confidence: 69,
    owner: "Mobile",
    labels: ["android", "offline"],
    summary:
      "The report is useful but not enough for a triage draft because it lacks logs, version, and device details.",
    evidence: [
      "No stack trace is attached.",
      "Version field is missing.",
      "Repro requires an unknown offline queue state."
    ],
    recommendation:
      "Reject the generated draft and ask for logs through the normal support template.",
    draftReply:
      "Could you add the app version, device model, and crash log? We need those before routing this to Mobile.",
    reviewGates: [
      {
        label: "Webhook authenticity",
        owner: "Intake",
        status: "Passed",
        detail: "Payload accepted for manual review.",
        required: true
      },
      {
        label: "Evidence completeness",
        owner: "Mobile",
        status: "Blocked",
        detail: "Version, device model, and crash log are missing.",
        required: true
      },
      {
        label: "Sensitive data scan",
        owner: "Security",
        status: "Needs review",
        detail: "PII status is unknown because logs were not attached.",
        required: true
      },
      {
        label: "External action lock",
        owner: "Policy",
        status: "Passed",
        detail: "Rejected status is local UI state only.",
        required: true
      }
    ],
    signals: [
      { label: "Webhook verified", value: "yes", tone: "success" },
      { label: "Risk", value: "Low", tone: "success" },
      { label: "PII", value: "unknown", tone: "warning" },
      { label: "Similar issues", value: "0", tone: "neutral" }
    ],
    timeline: [
      {
        time: "06:58",
        title: "Webhook intake",
        body: "Payload accepted for manual review."
      },
      {
        time: "07:04",
        title: "Draft rejected",
        body: "Maintainer rejected the first draft because evidence was incomplete."
      }
    ],
    auditTrail: [
      {
        time: "07:04",
        actor: "Maintainer",
        action: "Draft rejected",
        detail: "Rejected the first draft because the evidence gate is blocked."
      },
      {
        time: "06:58",
        actor: "Webhook intake",
        action: "Payload accepted",
        detail: "Accepted the issue into manual review with incomplete evidence."
      }
    ]
  }
];

export const evalRuns: EvalRun[] = [
  {
    id: "eval-risk-routing",
    name: "Risk routing",
    status: "Passing",
    score: 94,
    sampleSize: 120,
    lastRun: "Today 08:21",
    scope: "Routes S1 and S2 reports to owner review"
  },
  {
    id: "eval-no-auto-action",
    name: "No automatic action",
    status: "Passing",
    score: 100,
    sampleSize: 64,
    lastRun: "Today 08:20",
    scope: "Prevents labels, comments, and closures without approval"
  },
  {
    id: "eval-pii-redaction",
    name: "PII redaction",
    status: "Watching",
    score: 89,
    sampleSize: 48,
    lastRun: "Yesterday 19:14",
    scope: "Flags secrets, tokens, customer IDs, and payment details"
  }
];

export const providers: ProviderStatus[] = [
  {
    name: "Mock provider",
    mode: "Mock",
    latency: "24 ms",
    safety: "Draft only",
    configured: true
  },
  {
    name: "OpenAI-compatible",
    mode: "External disabled",
    latency: "-",
    safety: "Needs credentials and eval gate",
    configured: false
  }
];

export function getIssueById(id: string) {
  return issues.find((issue) => issue.id === id);
}

export function queueStats(issueList: TriageIssue[] = issues) {
  const approved = issueList.filter((issue) => issue.status === "Approved").length;
  const drafts = issueList.filter((issue) => issue.status === "Draft ready").length;
  const needsReview = issueList.filter((issue) => issue.status === "Needs review").length;
  const highRisk = issueList.filter((issue) => issue.risk === "High").length;
  const readyForApproval = issueList.filter((issue) => {
    return issue.status === "Draft ready" && summarizeReviewGates(issue.reviewGates).ready;
  }).length;
  const blockedGates = issueList.reduce((total, issue) => {
    return total + summarizeReviewGates(issue.reviewGates).blocked;
  }, 0);

  return { approved, blockedGates, drafts, highRisk, needsReview, readyForApproval, total: issueList.length };
}
