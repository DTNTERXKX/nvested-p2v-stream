"use client";

import { useEffect, useState } from "react";
import type { AnalyticsSummary } from "@p2v/core";

interface AdminPayload {
  engines: {
    lockedImageEngine: string;
    lockedVideoEngine: string;
    gemini: { available: boolean; keySource: string; imageModel: string };
    higgsfield: { available: boolean; keySource: string; videoModel: string };
    simpligen: { available: boolean; engineRunning: boolean; presetId: string };
  };
  pixels?: {
    gaIdConfigured: boolean;
    metaPixelConfigured: boolean;
  };
  analytics?: AnalyticsSummary;
  orders: Array<{
    id: string;
    planName: string;
    amountCents: number;
    mode: string;
    status: string;
    createdAt: string;
  }>;
  shoots: Array<{
    id: string;
    templateId: string;
    status: string;
    provider: string;
    aspectRatio?: string;
    estimatedCogsUsd: number;
    updatedAt: string;
  }>;
}

export default function LookbookAdminPage() {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [authError, setAuthError] = useState("");

  async function load() {
    setAuthError("");
    const token = new URLSearchParams(window.location.search).get("token");
    const url = token ? `/api/admin/state?token=${encodeURIComponent(token)}` : "/api/admin/state";
    const res = await fetch(url, { cache: "no-store" });
    if (res.status === 401) {
      setAuthError("Unauthorized. Open /admin?token=<ADMIN_ACCESS_TOKEN> to view internal telemetry.");
      return;
    }
    setData((await res.json()) as AdminPayload);
  }

  useEffect(() => {
    void load();
  }, []);

  if (authError) {
    return (
      <main className="lb-shell">
        <section className="lb-card">
          <h2>Internal Ops Restricted</h2>
          <p className="lb-sub">{authError}</p>
        </section>
      </main>
    );
  }

  const analytics = data?.analytics;
  const maxDailyViews = Math.max(1, ...(analytics?.dailySeries.map((d) => d.views) || [1]));
  const totalRevenueCents = (data?.orders || [])
    .filter((o) => o.status === "paid" || o.status === "consumed")
    .reduce((sum, o) => sum + o.amountCents, 0);

  return (
    <main className="lb-shell">
      <header className="lb-topbar">
        <div>
          <div className="lb-brand">RunwayLoom · Internal Admin &amp; $0 Analytics</div>
          <div style={{ fontSize: 12, opacity: 0.7 }}>
            NVESTED REALITY LLC · Internal Ops Only (Not Linked From Public Storefront)
          </div>
        </div>
        <button type="button" className="rl-btn-gold" onClick={() => void load()}>
          Refresh Telemetry
        </button>
      </header>

      {/* REAL-VISITOR & FUNNEL ANALYTICS ($0 BUILT-IN) */}
      <section className="lb-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0 }}>Real-Visitor &amp; Funnel Analytics ($0 First-Party)</h2>
          <div style={{ display: "flex", gap: 10, fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase" }}>
            <span className="lb-pill">
              GA4 Slot: {data?.pixels?.gaIdConfigured ? "ACTIVE" : "READY (Set NEXT_PUBLIC_GA_ID)"}
            </span>
            <span className="lb-pill">
              Meta Pixel: {data?.pixels?.metaPixelConfigured ? "ACTIVE" : "READY (Set NEXT_PUBLIC_META_PIXEL_ID)"}
            </span>
          </div>
        </div>

        <div className="lb-kpi-grid" style={{ marginTop: 18 }}>
          <div className="lb-mini">
            <h4>Unique Visitors (24h / 7d / All)</h4>
            <p className="lb-kpi-val">
              {analytics?.uniqueVisitors24h ?? 0}{" "}
              <span>/ {analytics?.uniqueVisitors7d ?? 0} / {analytics?.uniqueVisitors ?? 0}</span>
            </p>
          </div>
          <div className="lb-mini">
            <h4>Page Views (24h / 7d / All)</h4>
            <p className="lb-kpi-val">
              {analytics?.pageViews24h ?? 0}{" "}
              <span>/ {analytics?.pageViews7d ?? 0} / {analytics?.totalPageViews ?? 0}</span>
            </p>
          </div>
          <div className="lb-mini">
            <h4>Checkout Conversion</h4>
            <p className="lb-kpi-val">
              {analytics?.conversionRates.visitorToCheckoutPct ?? 0}%{" "}
              <span>visit→chk · {analytics?.conversionRates.checkoutToPaidPct ?? 0}% chk→paid</span>
            </p>
          </div>
          <div className="lb-mini">
            <h4>Paid Revenue</h4>
            <p className="lb-kpi-val">
              ${(totalRevenueCents / 100).toFixed(2)}{" "}
              <span>({analytics?.funnel.paidOrders ?? 0} paid orders)</span>
            </p>
          </div>
        </div>

        <div className="lb-grid-2" style={{ marginTop: 22 }}>
          <div className="lb-mini">
            <h4>Conversion Funnel</h4>
            {[
              { label: "Unique Visitors", count: analytics?.funnel.visitors ?? 0 },
              { label: "Lookbook / Stage Interactions", count: analytics?.funnel.lookInteractions ?? 0 },
              { label: "Checkout Initiated", count: analytics?.funnel.checkoutStarts ?? 0 },
              { label: "Paid Atelier Orders", count: analytics?.funnel.paidOrders ?? 0 },
              { label: "Contact Sheets Shot", count: analytics?.funnel.shootsCreated ?? 0 },
              { label: "Motion Films Rendered", count: analytics?.funnel.rendersStarted ?? 0 }
            ].map((step) => {
              const base = Math.max(1, analytics?.funnel.visitors ?? 1);
              const pct = Math.min(100, Math.round((step.count / base) * 100));
              return (
                <div key={step.label} style={{ marginTop: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                    <span>{step.label}</span>
                    <strong>{step.count}</strong>
                  </div>
                  <div className="lb-bar-track">
                    <div className="lb-bar-fill" style={{ width: `${step.count > 0 ? Math.max(4, pct) : 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lb-mini">
            <h4>Last 7 Days Traffic (UTC)</h4>
            <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
              {(analytics?.dailySeries || []).map((d) => (
                <div key={d.date} style={{ display: "grid", gridTemplateColumns: "92px 1fr 120px", gap: 10, alignItems: "center", fontSize: 12 }}>
                  <span style={{ opacity: 0.75 }}>{d.date}</span>
                  <div className="lb-bar-track">
                    <div
                      className="lb-bar-fill"
                      style={{ width: `${d.views > 0 ? Math.max(6, Math.round((d.views / maxDailyViews) * 100)) : 0}%` }}
                    />
                  </div>
                  <span style={{ textAlign: "right" }}>
                    {d.views}v · {d.visitors}u · {d.checkouts}c
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lb-grid-2" style={{ marginTop: 18 }}>
          <div className="lb-mini">
            <h4>Top Referrers</h4>
            {analytics?.topReferrers.length ? (
              <ul className="lb-list">
                {analytics.topReferrers.map((r) => (
                  <li key={r.source}>
                    <span>{r.source}</span>
                    <strong>{r.count}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="lb-sub">No page views recorded yet.</p>
            )}
          </div>
          <div className="lb-mini">
            <h4>Top UTM Campaigns</h4>
            {analytics?.topUtmCampaigns.length ? (
              <ul className="lb-list">
                {analytics.topUtmCampaigns.map((u) => (
                  <li key={u.campaign}>
                    <span>{u.campaign}</span>
                    <strong>{u.count}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="lb-sub">No UTM-tagged visits yet (use ?utm_source=...&amp;utm_campaign=...).</p>
            )}
          </div>
        </div>
      </section>

      <section className="lb-card">
        <h2>Locked Production Engines</h2>
        <div className="lb-grid-3">
          <div className="lb-mini">
            <h4>Image Engine</h4>
            <p>
              <strong>{data?.engines.lockedImageEngine || "Loading..."}</strong>
              <br />
              Status: {data?.engines.gemini.available ? `READY (${data.engines.gemini.keySource})` : "MISSING KEY"}
            </p>
          </div>
          <div className="lb-mini">
            <h4>Video Engine</h4>
            <p>
              <strong>{data?.engines.lockedVideoEngine || "Loading..."}</strong>
              <br />
              Status: {data?.engines.higgsfield.available ? `READY (${data.engines.higgsfield.keySource})` : "MISSING KEY"}
            </p>
          </div>
          <div className="lb-mini">
            <h4>Local Fallback · SimpliGen</h4>
            <p>
              <strong>{data?.engines.simpligen.presetId || "LTX 2.5"}</strong>
              <br />
              Status: {data?.engines.simpligen.available ? "ONLINE (Local GPU)" : "OFFLINE"}
            </p>
          </div>
        </div>
      </section>

      <section className="lb-card">
        <h2>Active Brand Plans ({data?.orders.length || 0})</h2>
        {data?.orders.length ? (
          <table className="lb-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Plan</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {data.orders.map((o) => (
                <tr key={o.id}>
                  <td>{o.id}</td>
                  <td>{o.planName}</td>
                  <td>${(o.amountCents / 100).toFixed(2)}</td>
                  <td>{o.status}</td>
                  <td>{o.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="lb-sub">No brand plans recorded yet.</p>
        )}
      </section>

      <section className="lb-card">
        <h2>Recent Campaign Shoots ({data?.shoots.length || 0})</h2>
        {data?.shoots.length ? (
          <table className="lb-table">
            <thead>
              <tr>
                <th>Job ID</th>
                <th>Template</th>
                <th>Aspect</th>
                <th>Engine</th>
                <th>Status</th>
                <th>Est COGS</th>
              </tr>
            </thead>
            <tbody>
              {data.shoots.map((j) => (
                <tr key={j.id}>
                  <td>{j.id}</td>
                  <td>{j.templateId}</td>
                  <td>{j.aspectRatio || "9:16"}</td>
                  <td>{j.provider}</td>
                  <td>{j.status}</td>
                  <td>${j.estimatedCogsUsd.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="lb-sub">No shoots recorded yet.</p>
        )}
      </section>

      <section className="lb-card">
        <h2>Recent Live Visitor Events ({analytics?.recentEvents.length || 0})</h2>
        {analytics?.recentEvents.length ? (
          <table className="lb-table">
            <thead>
              <tr>
                <th>Time (UTC)</th>
                <th>Event</th>
                <th>Visitor</th>
                <th>Path</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {analytics.recentEvents.map((ev) => (
                <tr key={ev.id}>
                  <td>{ev.createdAt.replace("T", " ").slice(0, 19)}</td>
                  <td><strong>{ev.event}</strong></td>
                  <td>{ev.visitorId.slice(0, 14)}</td>
                  <td>{ev.path}</td>
                  <td>{ev.meta ? JSON.stringify(ev.meta) : ev.utmCampaign || ev.referrer || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="lb-sub">No visitor events recorded yet.</p>
        )}
      </section>
    </main>
  );
}
