import { NextResponse } from "next/server";
import { syncMotionAndAssembleShoot } from "@p2v/core";

export const runtime = "nodejs";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const job = await syncMotionAndAssembleShoot(id, "/api/media");
    return NextResponse.json({ shoot: job });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync failed." },
      { status: 400 }
    );
  }
}
