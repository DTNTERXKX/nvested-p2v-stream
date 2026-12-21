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
 * Consumer-only public state for ReelCast.
 * Exposes zero internal engine, model, or COGS metadata.
 */
export async function GET() {
  const templates = getTemplatesBySurface("b2c").map((t) => ({
    id: t.id,
    niche: t.niche,
    title: t.title,
    tagline: t.tagline,
    priceDisplay: t.priceDisplay,
    accentHex: t.accentHex
  }));

  const subjects = listSubjectCards("b2c").map((s) => ({
    id: s.id,
    name: s.name,
    niche: s.niche,
    photoCount: s.photos.length,
    createdAt: s.createdAt
  }));

  const shoots = listShootJobs("b2c").map((j) => ({
    id: j.id,
    templateId: j.templateId,
    status: j.status,
    aspectRatio: j.aspectRatio || "9:16",
    candidateStills: j.candidateStills.map((st) => ({
      id: st.id,
      angleLabel: st.angleLabel,
      publicUrl: st.publicUrl,
      approved: st.approved
    })),
    approvedStillIds: j.approvedStillIds,
    pendingCount: j.pendingMotionJobs?.length || 0,
    completedCount: j.pendingMotionJobs?.filter((p) => p.status === "completed").length || 0,
    assembly: j.assembly
      ? {
          publicUrl: j.assembly.publicUrl,
          durationSec: j.assembly.durationSec,
          resolution: j.assembly.resolution
        }
      : undefined
  }));

  const orders = listOrders("b2c").map((o) => ({
    id: o.id,
    planId: o.planId,
    planName: o.planName,
    maxClips: o.maxClips,
    status: o.status,
    createdAt: o.createdAt
  }));

  return NextResponse.json({
    templates,
    pricing: getPricingBySurface("b2c"),
    audioTracks: listAudioTracks(),
    subjects,
    orders,
    shoots
  });
}
