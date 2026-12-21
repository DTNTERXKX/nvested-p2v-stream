import { NextResponse } from "next/server";
import {
  AnimationStyle,
  generateOneCrewCharacterSheet,
  getSubjectCard,
  resolveTargetRuntimeForPlan,
  startKeyframeShoot,
  verifyPaidOrder
} from "@p2v/core";

export const runtime = "nodejs";

/**
 * Payment-gated StoryCast storyboard creation.
 * Locked background engine: Nano Banana 3 (gemini-3-pro-image) with automatic hidden Character Sheet lock.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      orderId?: string;
      sessionId?: string;
      subjectCardId?: string;
      templateId?: string;
      aspectRatio?: "16:9" | "9:16";
      animationStyle?: AnimationStyle;
      childName?: string;
      dedication?: string;
      giftFromRelation?: string;
      giftFromName?: string;
      giftNote?: string;
      customerEmail?: string;
    };

    if (!body.orderId) {
      return NextResponse.json(
        { error: "Please complete checkout for a Holiday Media Bundle before creating your story." },
        { status: 402 }
      );
    }

    let paidOrder;
    try {
      paidOrder = await verifyPaidOrder(body.orderId, "storycast", body.sessionId);
    } catch (payErr) {
      return NextResponse.json(
        { error: payErr instanceof Error ? payErr.message : "Payment verification required." },
        { status: 402 }
      );
    }

    const style = body.animationStyle || "3d_animated";
    const subject = getSubjectCard(body.subjectCardId || "");
    if (!subject) {
      return NextResponse.json({ error: "Please upload your family photo first." }, { status: 400 });
    }

    const isFreePreview = paidOrder.planId === "story-free-preview";

    // Silently lock the hidden Character Sheet on Nano Banana 3 for paid multi-scene movies
    if (!isFreePreview && (!subject.characterSheetPath || subject.characterSheetStyle !== style)) {
      await generateOneCrewCharacterSheet({
        subjectCardId: subject.id,
        animationStyle: style,
        providerOverride: "gemini",
        mediaUrlPrefix: "/api/media"
      });
    }

    const job = await startKeyframeShoot({
      surface: "storycast",
      subjectCardId: subject.id,
      templateId: body.templateId || "story-visit-santa",
      tier: isFreePreview ? "free_teaser" : "paid_pack",
      planId: paidOrder.planId,
      targetRuntimeSec: isFreePreview ? 5 : resolveTargetRuntimeForPlan(paidOrder.planId),
      stillCountOverride: isFreePreview ? 1 : undefined,
      childName: body.childName,
      dedication: body.dedication,
      giftFromRelation: body.giftFromRelation,
      giftFromName: body.giftFromName,
      giftNote: body.giftNote,
      customerEmail: body.customerEmail,
      providerOverride: "gemini",
      aspectRatio: body.aspectRatio || "16:9",
      animationStyle: style
    });

    return NextResponse.json({ shoot: job }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create your storyboard scenes." },
      { status: 400 }
    );
  }
}
