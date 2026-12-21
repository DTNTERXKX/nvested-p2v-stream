import { NextResponse } from "next/server";
import { createPlanCheckout } from "@p2v/core";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { planId?: string; addColoringBook?: boolean };
    const origin = req.headers.get("origin") || "http://localhost:3093";
    const result = await createPlanCheckout({
      planId: body.planId || "story-christmas-short",
      addColoringBook: Boolean(body.addColoringBook),
      successUrl: `${origin}/?checkout=success`,
      cancelUrl: `${origin}/?checkout=cancelled`
    });
    return NextResponse.json({ checkout: result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout failed." },
      { status: 400 }
    );
  }
}
