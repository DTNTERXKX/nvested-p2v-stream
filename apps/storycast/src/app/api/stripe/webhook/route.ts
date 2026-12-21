import { NextResponse } from "next/server";
import { handleStripeWebhookPayload } from "@p2v/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe Webhook Handler for StoryCast (/api/stripe/webhook).
 * Verifies Stripe signature and marks checkout.session.completed orders as "paid".
 */
export async function POST(req: Request) {
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  try {
    const rawBody = await req.text();
    const result = handleStripeWebhookPayload({
      rawBody,
      signature,
      expectedSurface: "storycast"
    });
    return NextResponse.json({ received: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook verification failed." },
      { status: 400 }
    );
  }
}
