import { NextResponse } from "next/server";
import { renderAndAssembleShoot, verifyPaidOrder } from "@p2v/core";

export const runtime = "nodejs";

/**
 * Payment-gated StoryCast animation render.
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
        { error: "Payment is required before animating your movie." },
        { status: 402 }
      );
    }

    try {
      await verifyPaidOrder(body.orderId, "storycast", body.sessionId);
    } catch (payErr) {
      return NextResponse.json(
        { error: payErr instanceof Error ? payErr.message : "Payment verification required." },
        { status: 402 }
      );
    }

    // Locked PROD video engine: Higgsfield API HappyWan (alibaba/happy-wan/image-to-video)
    const job = await renderAndAssembleShoot(id, "/api/media", "higgsfield", body.audioTrack);
    return NextResponse.json({ shoot: job });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Story animation could not start." },
      { status: 400 }
    );
  }
}
