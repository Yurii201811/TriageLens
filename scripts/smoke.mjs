import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const port = Number(process.env.TRIAGELENS_SMOKE_PORT ?? 3210);
const baseUrl = `http://127.0.0.1:${port}`;
const startupTimeoutMs = 30_000;

const nextBin = fileURLToPath(new URL("../node_modules/.bin/next", import.meta.url));
const server = spawn(nextBin, ["dev", "--hostname", "127.0.0.1", "--port", String(port)], {
  env: {
    ...process.env,
    GITHUB_WEBHOOK_SECRET: "",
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

async function main() {
  try {
    await waitForServer();

    await assertPage("/", "Open evals");
    await assertPage("/queue", "Search issue metadata");
    await assertPage("/issues/issue-1840", "Generate draft");
    await assertPage("/settings", "Locked for this local-first slice");

    await assertJson("mock provider draft", "/api/provider/draft", {
      body: { issueId: "issue-1840", provider: "mock" },
      expectedStatus: 200,
      validate(payload) {
        assert(payload.provider === "Mock", "expected mock provider name");
        assert(payload.requiredApproval === true, "expected draft to require approval");
        assert(payload.automaticAction === false, "expected draft to avoid automatic action");
        assert(payload.issueId === "issue-1840", "expected requested issue id");
        assert(
          typeof payload.draft === "string" && payload.draft.includes("Thanks for flagging this"),
          "expected issue draft text"
        );
      }
    });

    await assertJson("external provider rejection", "/api/provider/draft", {
      body: { issueId: "issue-1840", provider: "openai" },
      expectedStatus: 400,
      validate(payload) {
        assert(payload.error === "External providers are disabled in this slice", "expected external provider error");
        assert(payload.requiredApproval === true, "expected approval boundary to stay explicit");
        assert(payload.automaticAction === false, "expected no automatic action");
      }
    });

    await assertJson("unknown issue draft rejection", "/api/provider/draft", {
      body: { issueId: "issue-missing", provider: "mock" },
      expectedStatus: 404,
      validate(payload) {
        assert(payload.error === "Issue not found", "expected missing issue error");
        assert(payload.requiredApproval === true, "expected approval boundary to stay explicit");
        assert(payload.automaticAction === false, "expected no automatic action");
      }
    });

    await assertJson("demo webhook intake", "/api/webhooks/github", {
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

    await assertRawJson("invalid demo webhook JSON", "/api/webhooks/github", {
      body: "not-json",
      expectedStatus: 400,
      validate(payload) {
        assert(payload.error === "Invalid JSON payload", "expected invalid JSON error");
      }
    });

    console.log("TriageLens smoke checks passed.");
  } finally {
    await stopServer();
  }
}

async function waitForServer() {
  const deadline = Date.now() + startupTimeoutMs;

  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Next dev exited early.\n${serverOutput}`);
    }

    try {
      const response = await fetch(`${baseUrl}/`);
      if (response.ok) {
        return;
      }
    } catch {
      // Keep polling until the startup timeout; Next dev needs a moment to bind.
    }

    await delay(250);
  }

  throw new Error(`Timed out waiting for Next dev at ${baseUrl}.\n${serverOutput}`);
}

async function assertPage(path, expectedText) {
  const response = await fetch(`${baseUrl}${path}`);
  assert(response.status === 200, `${path} returned ${response.status}`);

  const html = await response.text();
  assert(html.includes(expectedText), `${path} did not include "${expectedText}"`);
}

async function assertJson(name, path, { body, expectedStatus, validate }) {
  const response = await fetch(`${baseUrl}${path}`, {
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
    method: "POST"
  });
  const payload = await response.json();

  assert(response.status === expectedStatus, `${name} returned ${response.status}: ${JSON.stringify(payload)}`);
  validate(payload);
}

async function assertRawJson(name, path, { body, expectedStatus, validate }) {
  const response = await fetch(`${baseUrl}${path}`, {
    body,
    headers: { "Content-Type": "application/json" },
    method: "POST"
  });
  const payload = await response.json();

  assert(response.status === expectedStatus, `${name} returned ${response.status}: ${JSON.stringify(payload)}`);
  validate(payload);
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

async function stopServer() {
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
