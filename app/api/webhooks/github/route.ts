import { NextResponse } from "next/server";
import { isProduction, verifyGitHubSignature } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.text();
  const secret = process.env.GITHUB_WEBHOOK_SECRET;

  if (!secret) {
    if (isProduction()) {
      return NextResponse.json(
        {
          error: "Webhook secret is not configured",
          automaticAction: false
        },
        { status: 503 }
      );
    }

    const payload = parseJsonPayload(body);

    if (!payload.ok) {
      return invalidJsonResponse();
    }

    return NextResponse.json(
      {
        accepted: true,
        mode: "demo",
        verified: false,
        queuedFor: "manual review",
        automaticAction: false,
        payloadReceived: Boolean(payload.value)
      },
      { status: 202 }
    );
  }

  const signature = request.headers.get("x-hub-signature-256");
  const verified = verifyGitHubSignature({ body, secret, signature });

  if (!verified) {
    return NextResponse.json(
      {
        error: "Invalid GitHub webhook signature",
        automaticAction: false
      },
      { status: 401 }
    );
  }

  const payload = parseJsonPayload(body);

  if (!payload.ok) {
    return invalidJsonResponse();
  }

  const event = request.headers.get("x-github-event") ?? "unknown";

  return NextResponse.json(
    {
      accepted: true,
      event,
      queuedFor: "manual review",
      automaticAction: false,
      payloadReceived: Boolean(payload.value)
    },
    { status: 202 }
  );
}

function parseJsonPayload(body: string) {
  try {
    return { ok: true, value: JSON.parse(body) as unknown };
  } catch {
    return { ok: false, value: null };
  }
}

function invalidJsonResponse() {
  return NextResponse.json(
    {
      error: "Invalid JSON payload",
      automaticAction: false
    },
    { status: 400 }
  );
}
