import { NextResponse } from "next/server";
import { recordAnalyticsEvent, type AnalyticsEventType } from "@p2v/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_EVENTS = new Set<AnalyticsEventType>([
  "page_view",
  "look_select",
  "audio_toggle",
  "checkout_start",
  "checkout_complete",
  "shoot_created",
  "render_started"
]);

const BOT_UA_PATTERN =
  /bot|crawler|spider|slurp|headless|lighthouse|pingdom|uptimerobot|render-health|curl|wget|python-requests/i;

export async function POST(req: Request) {
  try {
    const ua = req.headers.get("user-agent") || "";
    if (BOT_UA_PATTERN.test(ua)) {
      return NextResponse.json({ ok: true, ignored: "bot" });
    }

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

    const eventType = body.event as AnalyticsEventType;
    if (!eventType || !ALLOWED_EVENTS.has(eventType)) {
      return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    }

    const cleanPath = typeof body.path === "string" ? body.path : "/";
    if (cleanPath.startsWith("/admin")) {
      return NextResponse.json({ ok: true, ignored: "admin" });
    }

    const cleanMeta: Record<string, string | number> | undefined =
      body.meta && typeof body.meta === "object"
        ? Object.fromEntries(
            Object.entries(body.meta)
              .slice(0, 8)
              .filter(([, v]) => typeof v === "string" || typeof v === "number")
              .map(([k, v]) => [k.slice(0, 40), typeof v === "string" ? v.slice(0, 120) : v])
          )
        : undefined;

    recordAnalyticsEvent({
      surface: "b2b",
      event: eventType,
      visitorId: typeof body.visitorId === "string" && body.visitorId.trim() ? body.visitorId.trim() : "anon",
      path: cleanPath,
      referrer: typeof body.referrer === "string" ? body.referrer : undefined,
      utmSource: typeof body.utmSource === "string" ? body.utmSource : undefined,
      utmMedium: typeof body.utmMedium === "string" ? body.utmMedium : undefined,
      utmCampaign: typeof body.utmCampaign === "string" ? body.utmCampaign : undefined,
      meta: cleanMeta
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
