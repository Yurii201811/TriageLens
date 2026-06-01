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

    return NextResponse.json(
      {
        accepted: true,
        mode: "demo",
        verified: false,
        queuedFor: "manual review",
        automaticAction: false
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

  let payload: unknown = null;

  try {
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const event = request.headers.get("x-github-event") ?? "unknown";

  return NextResponse.json(
    {
      accepted: true,
      event,
      queuedFor: "manual review",
      automaticAction: false,
      payloadReceived: Boolean(payload)
    },
    { status: 202 }
  );
}
