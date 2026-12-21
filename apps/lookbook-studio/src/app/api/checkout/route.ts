import { NextResponse } from "next/server";
import { createPlanCheckout } from "@p2v/core";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { planId?: string };
    const origin = req.headers.get("origin") || "http://localhost:3082";
    const result = await createPlanCheckout({
      planId: body.planId || "b2b-growth",
      successUrl: `${origin}/?subscription=active`,
      cancelUrl: `${origin}/?subscription=cancelled`
    });
    return NextResponse.json({ checkout: result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Subscription checkout failed." },
      { status: 400 }
    );
  }
}
