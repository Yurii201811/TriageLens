import { NextResponse } from "next/server";
import { createMockDraft, type DraftRequest } from "@/lib/provider";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return safetyBoundaryError("Invalid JSON payload", 400);
  }

  if (!isRecord(payload)) {
    return safetyBoundaryError("Draft request must be a JSON object", 400);
  }

  if (payload.provider !== "mock") {
    if (typeof payload.provider === "string" && payload.provider.length > 0) {
      return safetyBoundaryError("External providers are disabled in this slice", 400);
    }

    return safetyBoundaryError("Mock provider is required in this slice", 400);
  }

  if (typeof payload.issueId !== "string" || payload.issueId.trim().length === 0) {
    return safetyBoundaryError("Issue ID is required", 400);
  }

  const draftRequest: DraftRequest = {
    issueId: payload.issueId.trim(),
    provider: payload.provider
  };
  const draft = createMockDraft(draftRequest);

  if (!draft) {
    return safetyBoundaryError("Issue not found", 404);
  }

  return NextResponse.json(draft, { status: 200 });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safetyBoundaryError(error: string, status: 400 | 404) {
  return NextResponse.json(
    {
      error,
      requiredApproval: true,
      automaticAction: false
    },
    { status }
  );
}
