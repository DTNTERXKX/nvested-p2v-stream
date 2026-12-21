import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { AnimationStyle, getSubjectCard, savePreviewLead, startKeyframeShoot } from "@p2v/core";

export const runtime = "nodejs";

// Lightweight per-subject guard so free previews stay ~4c each and cannot be abused
const previewCounts = new Map<string, number>();

/**
 * Free 1-Still Watermarked First-Look Preview for StoryCast with email lead capture.
 * Generates ONLY Scene 1 (watermarked) without running character sheet or video credits (~$0.04 COGS).
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      subjectCardId?: string;
      templateId?: string;
      aspectRatio?: "16:9" | "9:16";
      animationStyle?: AnimationStyle;
      email?: string;
      dedication?: string;
    };

    const email = (body.email || "").trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address so we can save your Free First-Look preview." },
        { status: 400 }
      );
    }

    const subject = getSubjectCard(body.subjectCardId || "");
    if (!subject) {
      return NextResponse.json(
        { error: "Please upload at least one family photo first." },
        { status: 400 }
      );
    }

    const used = previewCounts.get(subject.id) || 0;
    if (used >= 2) {
      return NextResponse.json(
        { error: "You have already generated your free First-Look preview. Unlock a bundle below to create all 6 scenes and your full movie." },
        { status: 429 }
      );
    }

    const providerMode = process.env.GEMINI_API_KEY?.trim() ? "gemini" : "mock";
    const style = body.animationStyle || "3d_animated";
    const templateId = body.templateId || "story-visit-santa";

    const job = await startKeyframeShoot({
      surface: "storycast",
      subjectCardId: subject.id,
      templateId,
      tier: "free_teaser",
      stillCountOverride: 1,
      dedication: body.dedication,
      customerEmail: email,
      providerOverride: providerMode,
      aspectRatio: body.aspectRatio || "16:9",
      animationStyle: style
    });

    previewCounts.set(subject.id, used + 1);

    const previewStill = job.candidateStills[0];
    const previewUrl = previewStill?.publicUrl || "";

    savePreviewLead({
      id: `lead_${crypto.randomBytes(4).toString("hex")}`,
      surface: "storycast",
      email,
      familyName: subject.name,
      templateId,
      dedication: body.dedication?.trim() || undefined,
      previewJobId: job.id,
      previewUrl,
      createdAt: new Date().toISOString()
    });

    return NextResponse.json(
      {
        preview: {
          jobId: job.id,
          publicUrl: previewUrl,
          angleLabel: previewStill?.angleLabel || "First Look Preview"
        }
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create your free preview." },
      { status: 400 }
    );
  }
}
