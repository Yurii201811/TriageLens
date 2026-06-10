import { NextResponse } from "next/server";
import { createMockDraft, type DraftRequest } from "@/lib/provider";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: DraftRequest;

  try {
    payload = (await request.json()) as DraftRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (payload.provider && payload.provider !== "mock") {
    return NextResponse.json(
      {
        error: "External providers are disabled in this slice",
        requiredApproval: true,
        automaticAction: false
      },
      { status: 400 }
    );
  }

  const draft = createMockDraft(payload);

  if (!draft) {
    return NextResponse.json(
      {
        error: "Issue not found",
        requiredApproval: true,
        automaticAction: false
      },
      { status: 404 }
    );
  }

  return NextResponse.json(draft, { status: 200 });
}
