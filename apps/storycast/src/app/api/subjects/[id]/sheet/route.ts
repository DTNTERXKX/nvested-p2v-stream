import { NextResponse } from "next/server";
import { AnimationStyle, generateOneCrewCharacterSheet, ProviderMode } from "@p2v/core";

export const runtime = "nodejs";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as {
      animationStyle?: AnimationStyle;
      provider?: ProviderMode;
    };
    const subject = await generateOneCrewCharacterSheet({
      subjectCardId: id,
      animationStyle: body.animationStyle || "3d_animated",
      providerOverride: body.provider || "gemini",
      mediaUrlPrefix: "/api/media"
    });
    return NextResponse.json({ subject });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Character sheet generation failed." },
      { status: 400 }
    );
  }
}
