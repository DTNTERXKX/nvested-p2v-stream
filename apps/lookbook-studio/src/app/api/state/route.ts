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
 * Client-safe public state for Lookbook Studio.
 * Exposes zero internal engine, model, or COGS metadata.
 */
export async function GET() {
  const templates = getTemplatesBySurface("b2b").map((t) => ({
    id: t.id,
    title: t.title,
    tagline: t.tagline,
    priceDisplay: t.priceDisplay,
    accentHex: t.accentHex,
    isHookMatrix: Boolean(t.isHookMatrix)
  }));

  const subjects = listSubjectCards("b2b").map((s) => ({
    id: s.id,
    name: s.name,
    skuCode: s.skuCode,
    brandTalentName: s.brandTalentName,
    photoCount: s.photos.length,
    createdAt: s.createdAt
  }));

  const shoots = listShootJobs("b2b").map((j) => ({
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
          resolution: j.assembly.resolution,
          hookVariants: j.assembly.hookVariants?.map((hv) => ({
            hookLabel: hv.hookLabel,
            publicUrl: hv.publicUrl
          }))
        }
      : undefined
  }));

  const orders = listOrders("b2b").map((o) => ({
    id: o.id,
    planId: o.planId,
    planName: o.planName,
    maxClips: o.maxClips,
    status: o.status,
    createdAt: o.createdAt
  }));

  return NextResponse.json({
    templates,
    pricing: getPricingBySurface("b2b"),
    audioTracks: listAudioTracks(),
    subjects,
    orders,
    shoots
  });
}
