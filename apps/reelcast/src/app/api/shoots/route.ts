import { NextResponse } from "next/server";
import {
  getSubjectCard,
  recordAnalyticsEvent,
  startKeyframeShoot,
  verifyPaidOrder
} from "@p2v/core";

export const runtime = "nodejs";

/**
 * Payment-gated ReelCast shoot creation.
 * Locked background image engine: Nano Banana 3 (gemini-3-pro-image).
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      orderId?: string;
      sessionId?: string;
      subjectCardId?: string;
      templateId?: string;
      aspectRatio?: "9:16" | "16:9";
      visitorId?: string;
    };

    if (!body.orderId) {
      return NextResponse.json(
        { error: "Please unlock a PopcornSnap pack or Free 5-Sec Preview before creating your shoot." },
        { status: 402 }
      );
    }

    let paidOrder;
    try {
      paidOrder = await verifyPaidOrder(body.orderId, "b2c", body.sessionId);
    } catch (payErr) {
      return NextResponse.json(
        { error: payErr instanceof Error ? payErr.message : "Payment verification required." },
        { status: 402 }
      );
    }

    const subject = getSubjectCard(body.subjectCardId || "");
    if (!subject) {
      return NextResponse.json({ error: "Please upload your photos first." }, { status: 400 });
    }

    const isFreePreview = paidOrder.planId === "b2c-free-preview";
    const job = await startKeyframeShoot({
      surface: "b2c",
      subjectCardId: subject.id,
      templateId: body.templateId || "b2c-pet-detective",
      tier: isFreePreview ? "free_teaser" : "paid_pack",
      stillCountOverride: isFreePreview ? 1 : undefined,
      providerOverride: "gemini",
      aspectRatio: body.aspectRatio || "9:16"
    });

    recordAnalyticsEvent({
      surface: "b2c",
      event: "shoot_created",
      visitorId: body.visitorId || "server",
      path: "/api/shoots",
      meta: { templateId: job.templateId, tier: job.tier, aspectRatio: job.aspectRatio || "9:16" }
    });

    return NextResponse.json({ shoot: job }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create your cinema stills." },
      { status: 400 }
    );
  }
}
