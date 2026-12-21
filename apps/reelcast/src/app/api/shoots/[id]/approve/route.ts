import { NextResponse } from "next/server";
import { approveShootKeyframes } from "@p2v/core";

export const runtime = "nodejs";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as { approvedStillIds?: string[] };
    const job = approveShootKeyframes(id, body.approvedStillIds || []);
    return NextResponse.json({ shoot: job });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Approval failed." },
      { status: 400 }
    );
  }
}
