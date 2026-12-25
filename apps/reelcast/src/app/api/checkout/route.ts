import { NextResponse } from "next/server";
import { createPlanCheckout, recordAnalyticsEvent } from "@p2v/core";

export const runtime = "nodejs";

function resolvePublicOrigin(req: Request, fallbackLocal: string): string {
  const headerOrigin = req.headers.get("origin")?.trim();
  if (headerOrigin && /^https?:\/\//i.test(headerOrigin) && !/localhost|127\.0\.0\.1/i.test(headerOrigin)) {
    return headerOrigin.replace(/\/+$/, "");
  }
  const fromEnv = (process.env.PUBLIC_APP_URL || process.env.RENDER_EXTERNAL_URL || "").trim().replace(/\/+$/, "");
  if (fromEnv) return fromEnv;
  const fwdHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").split(",")[0].trim();
  const fwdProto = (req.headers.get("x-forwarded-proto") || "https").split(",")[0].trim();
  if (fwdHost && !/localhost|127\.0\.0\.1/i.test(fwdHost)) {
    return `${fwdProto}://${fwdHost}`;
  }
  return headerOrigin ? headerOrigin.replace(/\/+$/, "") : fallbackLocal;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { planId?: string; visitorId?: string };
    const planId = body.planId || "b2c-pack-standard";
    const origin = resolvePublicOrigin(req, "http://localhost:3081");
    const result = await createPlanCheckout({
      planId,
      successUrl: `${origin}/?checkout=success`,
      cancelUrl: `${origin}/?checkout=cancelled`
    });
    recordAnalyticsEvent({
      surface: "b2c",
      event: "checkout_start",
      visitorId: body.visitorId || "server",
      path: "/api/checkout",
      meta: { planId, mode: result.mode, amountCents: result.amountCents }
    });
    return NextResponse.json({ checkout: result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout failed." },
      { status: 400 }
    );
  }
}
