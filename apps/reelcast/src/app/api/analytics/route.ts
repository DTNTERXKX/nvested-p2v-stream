import { NextResponse } from "next/server";
import { recordAnalyticsEvent, type AnalyticsEventType } from "@p2v/core";

export const runtime = "nodejs";

const ALLOWED_EVENTS = new Set<AnalyticsEventType>([
  "page_view",
  "look_select",
  "audio_toggle",
  "checkout_start",
  "checkout_complete",
  "shoot_created",
  "render_started"
]);

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      event?: string;
      visitorId?: string;
      path?: string;
      referrer?: string;
      utmSource?: string;
      utmMedium?: string;
      utmCampaign?: string;
      meta?: Record<string, string | number>;
    };

    if (!body.event || !ALLOWED_EVENTS.has(body.event as AnalyticsEventType)) {
      return NextResponse.json({ error: "Invalid analytics event." }, { status: 400 });
    }

    const saved = recordAnalyticsEvent({
      surface: "b2c",
      event: body.event as AnalyticsEventType,
      visitorId: body.visitorId || "anon",
      path: body.path || "/",
      referrer: body.referrer,
      utmSource: body.utmSource,
      utmMedium: body.utmMedium,
      utmCampaign: body.utmCampaign,
      meta: body.meta
    });

    return NextResponse.json({ ok: true, id: saved.id });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
