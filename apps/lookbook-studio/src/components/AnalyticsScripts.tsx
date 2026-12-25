"use client";

import { useEffect } from "react";
import Script from "next/script";
import type { AnalyticsEventType } from "@p2v/core";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID?.trim() || "";
const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() || "";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

function getOrCreateVisitorId(): string {
  if (typeof window === "undefined") return "server";
  try {
    const key = "rl_vid";
    const existing = window.localStorage.getItem(key);
    if (existing && existing.length >= 8) return existing;
    const next = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(key, next);
    return next;
  } catch {
    return `v_ephemeral_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function trackRunwayEvent(
  event: AnalyticsEventType,
  meta?: Record<string, string | number>
): void {
  if (typeof window === "undefined") return;
  const path = window.location.pathname || "/";
  if (path.startsWith("/admin")) return;

  const search = new URLSearchParams(window.location.search);
  const payload = {
    event,
    visitorId: getOrCreateVisitorId(),
    path,
    referrer: document.referrer || undefined,
    utmSource: search.get("utm_source") || undefined,
    utmMedium: search.get("utm_medium") || undefined,
    utmCampaign: search.get("utm_campaign") || undefined,
    meta
  };

  try {
    void fetch("/api/analytics/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true
    });
  } catch {
    // Non-blocking
  }

  // Forward key funnel events to optional GA4 & Meta Pixel slots if configured
  if (GA_ID && typeof window.gtag === "function") {
    window.gtag("event", event, meta || {});
  }
  if (META_PIXEL_ID && typeof window.fbq === "function") {
    if (event === "checkout_start") {
      window.fbq("track", "InitiateCheckout", meta || {});
    } else if (event === "checkout_complete") {
      window.fbq("track", "Purchase", meta || {});
    } else if (event !== "page_view") {
      window.fbq("trackCustom", event, meta || {});
    }
  }
}

export default function AnalyticsScripts() {
  useEffect(() => {
    trackRunwayEvent("page_view");
  }, []);

  return (
    <>
      {GA_ID ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`}
            strategy="afterInteractive"
          />
          <Script id="rl-ga4-init" strategy="afterInteractive">
            {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('js', new Date());
gtag('config', '${GA_ID.replace(/'/g, "")}', { anonymize_ip: true });`}
          </Script>
        </>
      ) : null}

      {META_PIXEL_ID ? (
        <Script id="rl-meta-pixel-init" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${META_PIXEL_ID.replace(/'/g, "")}');
fbq('track', 'PageView');`}
        </Script>
      ) : null}
    </>
  );
}
