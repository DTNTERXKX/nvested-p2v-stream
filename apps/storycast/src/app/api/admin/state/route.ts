import { NextResponse } from "next/server";
import {
  checkGeminiStatus,
  checkHiggsfieldStatus,
  checkLuluStatus,
  checkSimpliGenStatus,
  getTemplatesBySurface,
  listOrders,
  listPreviewLeads,
  listShootJobs,
  listSubjectCards,
  listTemplatePlateMap
} from "@p2v/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Internal-only telemetry for /admin dashboard.
 * When ADMIN_ACCESS_TOKEN is set in production, requires ?token=<token> or x-admin-token header.
 */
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

  const [simpligen, higgsfield, gemini, lulu] = await Promise.all([
    checkSimpliGenStatus(),
    Promise.resolve(checkHiggsfieldStatus()),
    Promise.resolve(checkGeminiStatus()),
    Promise.resolve(checkLuluStatus())
  ]);
  const templates = getTemplatesBySurface("storycast");
  return NextResponse.json({
    engines: {
      lockedImageEngine: "Nano Banana 3 (gemini-3-pro-image)",
      lockedVideoEngine: "Higgsfield API HappyWan (alibaba/happy-wan/image-to-video)",
      gemini,
      higgsfield,
      simpligen,
      lulu
    },
    plateMap: listTemplatePlateMap(templates.map((t) => t.id)),
    orders: listOrders("storycast"),
    leads: listPreviewLeads("storycast"),
    subjects: listSubjectCards("storycast"),
    shoots: listShootJobs("storycast")
  });
}
