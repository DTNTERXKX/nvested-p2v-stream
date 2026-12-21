import { NextResponse } from "next/server";
import {
  getSubjectCard,
  startKeyframeShoot,
  verifyPaidOrder
} from "@p2v/core";

export const runtime = "nodejs";

/**
 * Payment-gated Lookbook Studio SKU shoot creation.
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
    };

    if (!body.orderId) {
      return NextResponse.json(
        { error: "Please activate a RunwayLoom plan before generating SKU lookbooks." },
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

    const subject = getSubjectCard(body.subjectCardId || "");
    if (!subject) {
      return NextResponse.json({ error: "Please upload your SKU flat-lay or talent photos first." }, { status: 400 });
    }

    const job = await startKeyframeShoot({
      surface: "b2b",
      subjectCardId: subject.id,
      templateId: body.templateId || "b2b-streetwear-walk",
      tier: "growth",
      providerOverride: "gemini",
      aspectRatio: body.aspectRatio || "9:16"
    });

    return NextResponse.json({ shoot: job }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate lookbook stills." },
      { status: 400 }
    );
  }
}
