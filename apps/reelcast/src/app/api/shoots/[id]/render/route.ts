import { NextResponse } from "next/server";
import { recordAnalyticsEvent, renderAndAssembleShoot, verifyPaidOrder } from "@p2v/core";

export const runtime = "nodejs";

/**
 * Payment-gated ReelCast animation render.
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
      visitorId?: string;
    };

    if (!body.orderId) {
      return NextResponse.json(
        { error: "Payment is required before animating your reel." },
        { status: 402 }
      );
    }

    try {
      await verifyPaidOrder(body.orderId, "b2c", body.sessionId);
    } catch (payErr) {
      return NextResponse.json(
        { error: payErr instanceof Error ? payErr.message : "Payment verification required." },
        { status: 402 }
      );
    }

    const job = await renderAndAssembleShoot(id, "/api/media", "higgsfield", body.audioTrack);
    recordAnalyticsEvent({
      surface: "b2c",
      event: "render_started",
      visitorId: body.visitorId || "server",
      path: `/api/shoots/${id}/render`,
      meta: { shootId: id, templateId: job.templateId }
    });
    return NextResponse.json({ shoot: job });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not animate your reel." },
      { status: 400 }
    );
  }
}
