import { NextResponse } from "next/server";
import { renderAndAssembleShoot, verifyPaidOrder } from "@p2v/core";

export const runtime = "nodejs";

/**
 * Payment-gated Lookbook Studio campaign animation render.
 * Locked background video engine: Higgsfield API HappyWan (alibaba/happy-wan/image-to-video).
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as {
      orderId?: string;
      sessionId?: string;
      audioTrack?: string;
    };

    if (!body.orderId) {
      return NextResponse.json(
        { error: "Active plan required before rendering campaign motion." },
        { status: 402 }
      );
    }

    try {
      await verifyPaidOrder(body.orderId, "b2b", body.sessionId);
    } catch (payErr) {
      return NextResponse.json(
        { error: payErr instanceof Error ? payErr.message : "Active subscription required." },
        { status: 402 }
      );
    }

    const job = await renderAndAssembleShoot(id, "/api/media", "higgsfield", body.audioTrack);
    return NextResponse.json({ shoot: job });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not render campaign video." },
      { status: 400 }
    );
  }
}
