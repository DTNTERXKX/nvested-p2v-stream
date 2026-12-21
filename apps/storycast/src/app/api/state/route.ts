import { NextResponse } from "next/server";
import {
  getPricingBySurface,
  getTemplatesBySurface,
  listAudioTracks,
  listOrders,
  listShootJobs,
  listSubjectCards
} from "@p2v/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Consumer-safe public state: zero internal engine/provider/API metadata exposed.
 */
export async function GET() {
  const templates = getTemplatesBySurface("storycast").map((t) => ({
    id: t.id,
    title: t.title,
    tagline: t.tagline,
    priceDisplay: t.priceDisplay,
    thumbnailUrl: `/themes/${t.id}.jpg`
  }));

  return NextResponse.json({
    app: "StoryCast",
    templates,
    pricing: getPricingBySurface("storycast"),
    audioTracks: listAudioTracks(),
    subjects: listSubjectCards("storycast").map((s) => ({
      id: s.id,
      name: s.name,
      photoCount: s.photos.length
    })),
    orders: listOrders("storycast").map((o) => ({
      id: o.id,
      planId: o.planId,
      planName: o.planName,
      maxClips: o.maxClips,
      status: o.status,
      createdAt: o.createdAt
    })),
    shoots: listShootJobs("storycast").map((j) => ({
      id: j.id,
      templateId: j.templateId,
      status: j.status,
      aspectRatio: j.aspectRatio || "16:9",
      animationStyle: j.animationStyle || "3d_animated",
      candidateStills: j.candidateStills.map((s) => ({
        id: s.id,
        angleLabel: s.angleLabel,
        publicUrl: s.publicUrl,
        approved: s.approved
      })),
      approvedStillIds: j.approvedStillIds,
      pendingCount: j.pendingMotionJobs?.length || 0,
      completedCount: (j.pendingMotionJobs || []).filter((p) => p.status === "completed").length,
      assembly: j.assembly
        ? {
            publicUrl: j.assembly.publicUrl,
            durationSec: j.assembly.durationSec,
            resolution: j.assembly.resolution
          }
        : undefined
    }))
  });
}
