import crypto from "node:crypto";
import Stripe from "stripe";
import { getOrder, saveOrder } from "./store";
import { PRICING_TIERS } from "./templates";
import { CheckoutSessionResult, PaidOrder } from "./types";

export function resolveTargetRuntimeForPlan(planId: string): number {
  if (planId === "story-mini-reel") return 60;
  if (planId === "story-christmas-short") return 180;
  if (
    planId === "story-digital-storybook" ||
    planId === "story-bedtime-special" ||
    planId === "story-season-pack"
  ) {
    return 300;
  }
  return 180;
}

export function resolveStoryCreditsForPlan(planId: string): number {
  return planId === "story-season-pack" ? 3 : 1;
}

function resolveMaxClipsForPlan(planId: string): number {
  if (planId === "story-free-preview" || planId === "b2c-free-preview") return 1;
  if (planId === "b2c-mini-drop") return 2;
  if (planId === "b2c-pack-standard" || planId === "b2b-starter" || planId === "story-mini-reel") return 3;
  if (
    planId === "b2c-vip-annual" ||
    planId === "b2b-growth" ||
    planId === "b2b-agency" ||
    planId === "story-christmas-short" ||
    planId === "story-digital-storybook" ||
    planId === "story-bedtime-special" ||
    planId === "story-season-pack"
  ) {
    return 6;
  }
  return 3;
}

export async function createPlanCheckout(params: {
  planId: string;
  successUrl: string;
  cancelUrl: string;
  addColoringBook?: boolean;
}): Promise<CheckoutSessionResult> {
  const tier = PRICING_TIERS.find((p) => p.id === params.planId);
  if (!tier) {
    throw new Error(`Unknown pricing tier: ${params.planId}`);
  }

  const includesColoringBook =
    Boolean(params.addColoringBook) || tier.id === "story-season-pack";
  const coloringBumpCents =
    Boolean(params.addColoringBook) && tier.id !== "story-season-pack" ? 799 : 0;
  const totalAmountCents = tier.priceCents + coloringBumpCents;

  // Instant $0 Free 5-Sec Preview unlock (works in production even when REQUIRE_LIVE_STRIPE=true)
  if (tier.priceCents === 0) {
    const orderId = `ord_free_${crypto.randomBytes(4).toString("hex")}`;
    const stubId = `cs_free_${tier.id}_${Date.now()}`;
    const order: PaidOrder = {
      id: orderId,
      surface: tier.surface,
      planId: tier.id,
      planName: tier.name,
      amountCents: 0,
      maxClips: 1,
      status: "paid",
      mode: "local_test",
      sessionId: stubId,
      createdAt: new Date().toISOString()
    };
    saveOrder(order);

    return {
      mode: "local_stub",
      planId: tier.id,
      planName: tier.name,
      amountCents: 0,
      checkoutUrl: `${params.successUrl}${params.successUrl.includes("?") ? "&" : "?"}order_id=${encodeURIComponent(orderId)}`,
      sessionId: stubId,
      orderId,
      note: `Free 5-second preview unlocked (${orderId}).`
    };
  }

  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const priceId = tier.stripePriceEnvKey ? process.env[tier.stripePriceEnvKey]?.trim() : undefined;
  const coloringPriceId = process.env.STRIPE_PRICE_STORY_COLORING_799?.trim();

  if (secretKey && priceId) {
    const stripe = new Stripe(secretKey);
    const orderId = `ord_${crypto.randomBytes(4).toString("hex")}`;
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
      { price: priceId, quantity: 1 }
    ];
    if (coloringBumpCents > 0) {
      if (coloringPriceId) {
        lineItems.push({ price: coloringPriceId, quantity: 1 });
      } else {
        lineItems.push({
          price_data: {
            currency: "usd",
            unit_amount: coloringBumpCents,
            product_data: {
              name: "Personalized Printable Coloring Book PDF",
              description: "Custom bold-outline children's coloring book starring your child (US Letter 8.5x11 PDF)"
            }
          },
          quantity: 1
        });
      }
    }
    const session = await stripe.checkout.sessions.create({
      mode: tier.interval === "one_time" ? "payment" : "subscription",
      line_items: lineItems,
      metadata: {
        orderId,
        planId: tier.id,
        surface: tier.surface,
        includesColoringBook: includesColoringBook ? "true" : "false"
      },
      success_url: `${params.successUrl}${params.successUrl.includes("?") ? "&" : "?"}order_id=${orderId}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: params.cancelUrl
    });

    const order: PaidOrder = {
      id: orderId,
      surface: tier.surface,
      planId: tier.id,
      planName: coloringBumpCents > 0 ? `${tier.name} + Coloring Book PDF` : tier.name,
      amountCents: totalAmountCents,
      maxClips: resolveMaxClipsForPlan(tier.id),
      storyCredits: resolveStoryCreditsForPlan(tier.id),
      includesColoringBook,
      status: "pending",
      mode: "stripe_live",
      sessionId: session.id,
      createdAt: new Date().toISOString()
    };
    saveOrder(order);

    return {
      mode: "stripe_live",
      planId: tier.id,
      planName: order.planName,
      amountCents: totalAmountCents,
      checkoutUrl: session.url || params.successUrl,
      sessionId: session.id,
      orderId,
      note: "Redirecting to secure Stripe Checkout..."
    };
  }

  if (process.env.REQUIRE_LIVE_STRIPE === "true") {
    throw new Error(
      `Live Stripe checkout is required in production, but STRIPE_SECRET_KEY or ${tier.stripePriceEnvKey} is not configured.`
    );
  }

  // Local checkout unlock (development/local testing when REQUIRE_LIVE_STRIPE is not true)
  const orderId = `ord_${crypto.randomBytes(4).toString("hex")}`;
  const stubId = `cs_local_${tier.id}_${Date.now()}`;
  const order: PaidOrder = {
    id: orderId,
    surface: tier.surface,
    planId: tier.id,
    planName: coloringBumpCents > 0 ? `${tier.name} + Coloring Book PDF` : tier.name,
    amountCents: totalAmountCents,
    maxClips: resolveMaxClipsForPlan(tier.id),
    storyCredits: resolveStoryCreditsForPlan(tier.id),
    includesColoringBook,
    status: "paid",
    mode: "local_test",
    sessionId: stubId,
    createdAt: new Date().toISOString()
  };
  saveOrder(order);

  return {
    mode: "local_stub",
    planId: tier.id,
    planName: order.planName,
    amountCents: totalAmountCents,
    checkoutUrl: `${params.successUrl}${params.successUrl.includes("?") ? "&" : "?"}order_id=${encodeURIComponent(orderId)}`,
    sessionId: stubId,
    orderId,
    note: `Order ${orderId} unlocked (${order.planName}).`
  };
}

/**
 * Verifies that an order is genuinely paid before allowing any image or video generation.
 * For live Stripe orders, confirms payment_status === "paid" directly with Stripe API.
 */
export async function verifyPaidOrder(
  orderId: string,
  expectedSurface: PaidOrder["surface"],
  sessionId?: string
): Promise<PaidOrder> {
  const order = getOrder(orderId);
  if (!order || order.surface !== expectedSurface) {
    throw new Error("Valid paid order not found. Please select a bundle and complete checkout first.");
  }

  if (order.status === "paid" || order.status === "consumed") {
    return order;
  }

  if (order.mode === "stripe_live") {
    const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
    if (!secretKey) {
      throw new Error("Stripe verification key is not configured on the server.");
    }
    const stripe = new Stripe(secretKey);
    const sid = sessionId?.trim() || order.sessionId;
    const session = await stripe.checkout.sessions.retrieve(sid);
    if (session.payment_status !== "paid") {
      throw new Error("Payment has not been completed yet. Please finish checkout to unlock your story.");
    }
    order.status = "paid";
    saveOrder(order);
    return order;
  }

  throw new Error("Order is not marked paid.");
}

/**
 * Verifies a Stripe webhook signature and marks checkout.session.completed orders as "paid".
 */
export function handleStripeWebhookPayload(params: {
  rawBody: string;
  signature: string;
  expectedSurface: PaidOrder["surface"];
}): { eventType: string; unlockedOrderId?: string } {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secretKey || !webhookSecret) {
    throw new Error("STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET must be configured.");
  }

  const stripe = new Stripe(secretKey);
  const event = stripe.webhooks.constructEvent(params.rawBody, params.signature, webhookSecret);

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = session.metadata?.orderId;
    const planId = session.metadata?.planId || "story-christmas-short";
    const surface = session.metadata?.surface;

    if (orderId && (!surface || surface === params.expectedSurface)) {
      const existing = getOrder(orderId);
      if (existing) {
        existing.status = "paid";
        existing.sessionId = session.id;
        saveOrder(existing);
      } else {
        const tier = PRICING_TIERS.find((p) => p.id === planId);
        saveOrder({
          id: orderId,
          surface: params.expectedSurface,
          planId,
          planName: tier?.name || "3-Min Family Movie",
          amountCents: session.amount_total || tier?.priceCents || 2499,
          maxClips: resolveMaxClipsForPlan(planId),
          status: "paid",
          mode: "stripe_live",
          sessionId: session.id,
          createdAt: new Date().toISOString()
        });
      }
      return { eventType: event.type, unlockedOrderId: orderId };
    }
  }

  return { eventType: event.type };
}
