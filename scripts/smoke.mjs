import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { fileURLToPath } from "node:url";

const basePort = Number(process.env.TRIAGELENS_SMOKE_PORT ?? 3210);
const requestTimeoutMs = 10_000;
const startupTimeoutMs = 30_000;
const webhookSecret = "triagelens-smoke-secret";

const nextBin = fileURLToPath(new URL("../node_modules/.bin/next", import.meta.url));

async function main() {
  await withServer({ githubWebhookSecret: "", port: basePort }, async (baseUrl) => {
    await assertPage(baseUrl, "/", ["Local review ledger", "Approval-ready", "No GitHub writes"]);
    await assertPage(baseUrl, "/queue", ["Approval ready", "review gates"]);
    await assertPage(baseUrl, "/issues/issue-1840", [
      "Required review gates",
      "Reviewer name",
      "Approve locally",
      "No automatic GitHub action"
    ]);
    await assertPage(baseUrl, "/issues/issue-1842", ["Audit trail", "Generate mock draft"]);
    await assertPage(baseUrl, "/settings", [
      "Locked for this local-first slice",
      "Reset demo data",
      "Signature check ready"
    ]);

    await assertJson(baseUrl, "mock provider draft", "/api/provider/draft", {
      body: { issueId: "issue-1840", provider: "mock" },
      expectedStatus: 200,
      validate(payload) {
        assert(payload.provider === "Mock", "expected mock provider name");
        assert(payload.requiredApproval === true, "expected draft to require approval");
        assert(payload.automaticAction === false, "expected draft to avoid automatic action");
        assert(payload.issueId === "issue-1840", "expected requested issue id");
        assert(payload.approvalGateSummary?.ready === false, "expected high-risk issue to need gate review");
        assert(payload.approvalGateSummary?.blocked === 1, "expected one blocked review gate");
        assert(Array.isArray(payload.approvalBlockers), "expected approval blockers");
        assert(payload.approvalBlockers.length === 2, "expected two open approval blockers");
        assert(
          payload.approvalBlockers.some((gate) => gate.label === "Sensitive affordance review" && gate.status === "Blocked"),
          "expected sensitive affordance blocker"
        );
        assert(
          typeof payload.draft === "string" && payload.draft.includes("Thanks for flagging this"),
          "expected issue draft text"
        );
      }
    });

    await assertJson(baseUrl, "external provider rejection", "/api/provider/draft", {
      body: { issueId: "issue-1840", provider: "openai" },
      expectedStatus: 400,
      validate(payload) {
        assert(payload.error === "External providers are disabled in this slice", "expected external provider error");
        assert(payload.requiredApproval === true, "expected approval boundary to stay explicit");
        assert(payload.automaticAction === false, "expected no automatic action");
      }
    });

    await assertJson(baseUrl, "missing provider rejection", "/api/provider/draft", {
      body: { issueId: "issue-1840" },
      expectedStatus: 400,
      validate(payload) {
        assert(payload.error === "Mock provider is required in this slice", "expected missing provider error");
        assert(payload.requiredApproval === true, "expected approval boundary to stay explicit");
        assert(payload.automaticAction === false, "expected no automatic action");
      }
    });

    await assertJson(baseUrl, "missing issue id draft rejection", "/api/provider/draft", {
      body: { provider: "mock" },
      expectedStatus: 400,
      validate(payload) {
        assert(payload.error === "Issue ID is required", "expected missing issue id error");
        assert(payload.requiredApproval === true, "expected approval boundary to stay explicit");
        assert(payload.automaticAction === false, "expected no automatic action");
      }
    });

    await assertJson(baseUrl, "unknown issue draft rejection", "/api/provider/draft", {
      body: { issueId: "issue-missing", provider: "mock" },
      expectedStatus: 404,
      validate(payload) {
        assert(payload.error === "Issue not found", "expected missing issue error");
        assert(payload.requiredApproval === true, "expected approval boundary to stay explicit");
        assert(payload.automaticAction === false, "expected no automatic action");
      }
    });

    await assertRawJson(baseUrl, "invalid provider draft shape", "/api/provider/draft", {
      body: "null",
      expectedStatus: 400,
      validate(payload) {
        assert(payload.error === "Draft request must be a JSON object", "expected JSON object error");
        assert(payload.requiredApproval === true, "expected approval boundary to stay explicit");
        assert(payload.automaticAction === false, "expected no automatic action");
      }
    });

    await assertRawJson(baseUrl, "invalid provider draft JSON", "/api/provider/draft", {
      body: "not-json",
      expectedStatus: 400,
      validate(payload) {
        assert(payload.error === "Invalid JSON payload", "expected invalid JSON error");
        assert(payload.requiredApproval === true, "expected approval boundary to stay explicit");
        assert(payload.automaticAction === false, "expected no automatic action");
      }
    });

    await assertJson(baseUrl, "demo webhook intake", "/api/webhooks/github", {
      body: { action: "opened", issue: { number: 1840 } },
      expectedStatus: 202,
      validate(payload) {
        assert(payload.accepted === true, "expected demo webhook to be accepted");
        assert(payload.mode === "demo", "expected demo mode without a secret");
        assert(payload.verified === false, "expected unverified demo intake");
        assert(payload.queuedFor === "manual review", "expected manual review queue");
        assert(payload.automaticAction === false, "expected no automatic action");
        assert(payload.payloadReceived === true, "expected webhook payload acknowledgement");
      }
    });

    await assertRawJson(baseUrl, "invalid demo webhook JSON", "/api/webhooks/github", {
      body: "not-json",
      expectedStatus: 400,
      validate(payload) {
        assert(payload.error === "Invalid JSON payload", "expected invalid JSON error");
        assert(payload.automaticAction === false, "expected no automatic action");
      }
    });
  });

  await withServer({ githubWebhookSecret: webhookSecret, port: basePort + 1 }, async (baseUrl) => {
    const body = JSON.stringify({ action: "opened", issue: { number: 1840 } });
    const signature = signWebhookBody(body);

    await assertRawJson(baseUrl, "signed webhook intake", "/api/webhooks/github", {
      body,
      expectedStatus: 202,
      headers: {
        "x-github-event": "issues",
        "x-hub-signature-256": signature
      },
      validate(payload) {
        assert(payload.accepted === true, "expected signed webhook to be accepted");
        assert(payload.event === "issues", "expected GitHub event name");
        assert(payload.queuedFor === "manual review", "expected manual review queue");
        assert(payload.automaticAction === false, "expected no automatic action");
        assert(payload.payloadReceived === true, "expected webhook payload acknowledgement");
      }
    });

    await assertRawJson(baseUrl, "invalid webhook signature", "/api/webhooks/github", {
      body,
      expectedStatus: 401,
      headers: {
        "x-hub-signature-256": "sha256=bad"
      },
      validate(payload) {
        assert(payload.error === "Invalid GitHub webhook signature", "expected signature error");
        assert(payload.automaticAction === false, "expected no automatic action");
      }
    });
  });

  console.log("TriageLens smoke checks passed.");
}

async function withServer({ githubWebhookSecret, port }, checks) {
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn(nextBin, ["dev", "--hostname", "127.0.0.1", "--port", String(port)], {
    env: {
      ...process.env,
      GITHUB_WEBHOOK_SECRET: githubWebhookSecret,
      NEXT_TELEMETRY_DISABLED: "1"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let serverOutput = "";

  server.stdout.on("data", (chunk) => {
    serverOutput += chunk;
  });

  server.stderr.on("data", (chunk) => {
    serverOutput += chunk;
  });

  try {
    await waitForServer(server, baseUrl, () => serverOutput);
    await checks(baseUrl);
  } finally {
    await stopServer(server);
  }
}

async function waitForServer(server, baseUrl, getServerOutput) {
  const deadline = Date.now() + startupTimeoutMs;

  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Next dev exited early.\n${getServerOutput()}`);
    }

    try {
      const response = await fetchWithTimeout(`${baseUrl}/`, { timeoutMs: 2_000 });
      if (response.ok) {
        return;
      }
    } catch {
      // Keep polling until the startup timeout; Next dev needs a moment to bind.
    }

    await delay(250);
  }

  throw new Error(`Timed out waiting for Next dev at ${baseUrl}.\n${getServerOutput()}`);
}

async function assertPage(baseUrl, path, expectedText) {
  const response = await fetchWithTimeout(`${baseUrl}${path}`);
  assert(response.status === 200, `${path} returned ${response.status}`);

  const html = await response.text();
  const expectedValues = Array.isArray(expectedText) ? expectedText : [expectedText];
  for (const value of expectedValues) {
    assert(html.includes(value), `${path} did not include "${value}"`);
  }
}

async function assertJson(baseUrl, name, path, { body, expectedStatus, validate }) {
  const response = await fetchWithTimeout(`${baseUrl}${path}`, {
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
    method: "POST"
  });
  const payload = await response.json();

  assert(response.status === expectedStatus, `${name} returned ${response.status}: ${JSON.stringify(payload)}`);
  validate(payload);
}

async function assertRawJson(baseUrl, name, path, { body, expectedStatus, headers = {}, validate }) {
  const response = await fetchWithTimeout(`${baseUrl}${path}`, {
    body,
    headers: { "Content-Type": "application/json", ...headers },
    method: "POST"
  });
  const payload = await response.json();

  assert(response.status === expectedStatus, `${name} returned ${response.status}: ${JSON.stringify(payload)}`);
  validate(payload);
}

function signWebhookBody(body) {
  return `sha256=${createHmac("sha256", webhookSecret).update(body).digest("hex")}`;
}

function fetchWithTimeout(url, options = {}) {
  const { timeoutMs = requestTimeoutMs, ...fetchOptions } = options;

  return fetch(url, {
    ...fetchOptions,
    signal: AbortSignal.timeout(timeoutMs)
  });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function stopServer(server) {
  if (server.exitCode !== null) {
    return;
  }

  server.kill("SIGTERM");

  await Promise.race([
    new Promise((resolve) => {
      server.once("exit", resolve);
    }),
    delay(3_000).then(() => {
      if (server.exitCode === null) {
        server.kill("SIGKILL");
      }
    })
  ]);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
