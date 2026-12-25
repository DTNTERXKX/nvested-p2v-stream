import { NextResponse } from "next/server";
import {
  checkGeminiStatus,
  checkHiggsfieldStatus,
  checkSimpliGenStatus,
  getAnalyticsSummary,
  listOrders,
  listShootJobs,
  listSubjectCards
} from "@p2v/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const requiredToken = process.env.ADMIN_ACCESS_TOKEN?.trim();
  if (requiredToken) {
    const url = new URL(req.url);
    const provided =
      url.searchParams.get("token")?.trim() ||
      req.headers.get("x-admin-token")?.trim();
    if (provided !== requiredToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const [simpligen, higgsfield, gemini] = await Promise.all([
    checkSimpliGenStatus(),
    Promise.resolve(checkHiggsfieldStatus()),
    Promise.resolve(checkGeminiStatus())
  ]);

  return NextResponse.json({
    engines: {
      lockedImageEngine: "Nano Banana 3 (gemini-3-pro-image)",
      lockedVideoEngine: "Higgsfield API HappyWan (alibaba/happy-wan/image-to-video)",
      gemini,
      higgsfield,
      simpligen
    },
    pixels: {
      gaIdConfigured: Boolean(process.env.NEXT_PUBLIC_GA_ID?.trim()),
      metaPixelConfigured: Boolean(process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim())
    },
    analytics: getAnalyticsSummary("b2b"),
    orders: listOrders("b2b"),
    subjects: listSubjectCards("b2b"),
    shoots: listShootJobs("b2b")
  });
}
