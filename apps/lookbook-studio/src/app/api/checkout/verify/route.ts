import { NextResponse } from "next/server";
import { verifyPaidOrder } from "@p2v/core";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { orderId?: string; sessionId?: string };
    if (!body.orderId) {
      return NextResponse.json({ error: "orderId is required." }, { status: 400 });
    }
    const order = await verifyPaidOrder(body.orderId, "b2b", body.sessionId);
    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Subscription verification failed." },
      { status: 402 }
    );
  }
}
