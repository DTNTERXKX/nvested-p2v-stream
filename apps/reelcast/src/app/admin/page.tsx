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
    gaId: string | null;
    metaPixelId: string | null;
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

export default function ReelCastAdminPage() {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [authError, setAuthError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setAuthError("");
    try {
      const token = new URLSearchParams(window.location.search).get("token");
      const url = token ? `/api/admin/state?token=${encodeURIComponent(token)}` : "/api/admin/state";
      const res = await fetch(url, { cache: "no-store" });
      if (res.status === 401) {
        setAuthError("Unauthorized. Open /admin?token=<ADMIN_ACCESS_TOKEN> to view internal telemetry.");
        return;
      }
      setData((await res.json()) as AdminPayload);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (authError) {
    return (
      <main className="ps-admin-shell">
        <section className="ps-admin-card">
          <h2>Internal Ops Restricted</h2>
          <p className="ps-admin-sub">{authError}</p>
        </section>
      </main>
    );
  }

  const a = data?.analytics;
  const maxDailyViews = Math.max(1, ...(a?.dailySeries.map((d) => d.views) || [1]));
  const funnelSteps = a
    ? [
        { label: "Unique Visitors", value: a.funnel.visitors },
        { label: "Poster Clicks", value: a.funnel.lookInteractions },
        { label: "Ticket Checkouts", value: a.funnel.checkoutStarts },
        { label: "Paid / Unlocked Orders", value: a.funnel.paidOrders },
        { label: "Storyboards Built", value: a.funnel.shootsCreated },
        { label: "Movies Rendered", value: a.funnel.rendersStarted }
      ]
    : [];
  const maxFunnel = Math.max(1, ...funnelSteps.map((s) => s.value));

  return (
    <main className="ps-admin-shell">
      <header className="ps-admin-topbar">
        <div>
          <div className="ps-admin-brand">PopcornSnap · Box Office Telemetry</div>
          <div className="ps-admin-sub">
            NVESTED REALITY LLC · Zero-Cost First-Party Analytics + Engine Ops
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span className={`ps-admin-pill ${data?.pixels?.gaId ? "ok" : ""}`}>
            GA4: {data?.pixels?.gaId || "Env Slot Ready"}
          </span>
          <span className={`ps-admin-pill ${data?.pixels?.metaPixelId ? "ok" : ""}`}>
            Meta Pixel: {data?.pixels?.metaPixelId || "Env Slot Ready"}
          </span>
          <button type="button" className="ps-btn-ghost" onClick={() => void load()}>
            {loading ? "Refreshing..." : "Refresh Telemetry"}
          </button>
        </div>
      </header>

      {/* REAL-VISITOR KPI STRIP */}
      <section className="ps-admin-kpi-grid">
        <div className="ps-admin-kpi">
          <div className="ps-admin-kpi-label">Unique Visitors (24h / 7d)</div>
          <div className="ps-admin-kpi-val">
            {a?.uniqueVisitors24h ?? 0} <span>/ {a?.uniqueVisitors7d ?? 0}</span>
          </div>
          <div className="ps-admin-kpi-foot">All-time unique: {a?.uniqueVisitors ?? 0}</div>
        </div>

        <div className="ps-admin-kpi">
          <div className="ps-admin-kpi-label">Page Views (24h / All)</div>
          <div className="ps-admin-kpi-val">
            {a?.pageViews24h ?? 0} <span>/ {a?.totalPageViews ?? 0}</span>
          </div>
          <div className="ps-admin-kpi-foot">7-day views: {a?.pageViews7d ?? 0}</div>
        </div>

        <div className="ps-admin-kpi">
          <div className="ps-admin-kpi-label">Visitor → Checkout</div>
          <div className="ps-admin-kpi-val">{a?.conversionRates.visitorToCheckoutPct ?? 0}%</div>
          <div className="ps-admin-kpi-foot">Checkouts started: {a?.funnel.checkoutStarts ?? 0}</div>
        </div>

        <div className="ps-admin-kpi">
          <div className="ps-admin-kpi-label">Visitor → Order</div>
          <div className="ps-admin-kpi-val">{a?.conversionRates.visitorToPaidPct ?? 0}%</div>
          <div className="ps-admin-kpi-foot">
            Checkout→Paid: {a?.conversionRates.checkoutToPaidPct ?? 0}%
          </div>
        </div>
      </section>

      {/* FUNNEL + 7-DAY TRAFFIC CHART */}
      <div className="ps-admin-two-col">
        <section className="ps-admin-card">
          <h2>Conversion Funnel (B2C)</h2>
          <div className="ps-funnel-list">
            {funnelSteps.map((step) => {
              const pct = Math.max(4, Math.round((step.value / maxFunnel) * 100));
              return (
                <div key={step.label} className="ps-funnel-row">
                  <div className="ps-funnel-meta">
                    <span>{step.label}</span>
                    <strong>{step.value}</strong>
                  </div>
                  <div className="ps-funnel-track">
                    <div className="ps-funnel-fill" style={{ width: `${step.value === 0 ? 0 : pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="ps-admin-card">
          <h2>Last 7 Days · Views &amp; Checkouts</h2>
          <div className="ps-bar-chart">
            {(a?.dailySeries || []).map((day) => {
              const heightPct = Math.max(6, Math.round((day.views / maxDailyViews) * 100));
              return (
                <div key={day.date} className="ps-bar-col">
                  <div className="ps-bar-count">{day.views}</div>
                  <div className="ps-bar-wrap">
                    <div
                      className="ps-bar-fill"
                      style={{ height: `${day.views === 0 ? 4 : heightPct}%` }}
                      title={`${day.date}: ${day.views} views, ${day.visitors} visitors, ${day.checkouts} checkouts`}
                    />
                  </div>
                  <div className="ps-bar-label">{day.date.slice(5)}</div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* REFERRERS + UTM CAMPAIGNS */}
      <div className="ps-admin-two-col">
        <section className="ps-admin-card">
          <h2>Top Referrers</h2>
          {a?.topReferrers.length ? (
            <table className="ps-admin-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Page Views</th>
                </tr>
              </thead>
              <tbody>
                {a.topReferrers.map((r) => (
                  <tr key={r.source}>
                    <td>{r.source}</td>
                    <td>{r.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="ps-admin-sub">No page views recorded yet.</p>
          )}
        </section>

        <section className="ps-admin-card">
          <h2>Top UTM Campaigns</h2>
          {a?.topUtmCampaigns.length ? (
            <table className="ps-admin-table">
              <thead>
                <tr>
                  <th>Source / Campaign</th>
                  <th>Visits</th>
                </tr>
              </thead>
              <tbody>
                {a.topUtmCampaigns.map((u) => (
                  <tr key={u.campaign}>
                    <td>{u.campaign}</td>
                    <td>{u.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="ps-admin-sub">
              Add <code>?utm_source=tiktok&amp;utm_campaign=pet_launch</code> to track ad links.
            </p>
          )}
        </section>
      </div>

      {/* LOCKED PRODUCTION ENGINES */}
      <section className="ps-admin-card">
        <h2>Locked Production Engines</h2>
        <div className="ps-admin-grid-3">
          <div className="ps-admin-mini">
            <h4>Image Engine</h4>
            <p>
              <strong>{data?.engines.lockedImageEngine || "Loading..."}</strong>
              <br />
              Status: {data?.engines.gemini.available ? `READY (${data.engines.gemini.keySource})` : "MISSING KEY"}
            </p>
          </div>
          <div className="ps-admin-mini">
            <h4>Video Engine</h4>
            <p>
              <strong>{data?.engines.lockedVideoEngine || "Loading..."}</strong>
              <br />
              Status: {data?.engines.higgsfield.available ? `READY (${data.engines.higgsfield.keySource})` : "MISSING KEY"}
            </p>
          </div>
          <div className="ps-admin-mini">
            <h4>Local Fallback · SimpliGen</h4>
            <p>
              <strong>{data?.engines.simpligen.presetId || "LTX 2.5"}</strong>
              <br />
              Status: {data?.engines.simpligen.available ? "ONLINE (Local GPU)" : "OFFLINE"}
            </p>
          </div>
        </div>
      </section>

      {/* PAID ORDERS */}
      <section className="ps-admin-card">
        <h2>Orders ({data?.orders.length || 0})</h2>
        {data?.orders.length ? (
          <table className="ps-admin-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Pack</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {data.orders.map((o) => (
                <tr key={o.id}>
                  <td><code>{o.id}</code></td>
                  <td>{o.planName}</td>
                  <td>${(o.amountCents / 100).toFixed(2)}</td>
                  <td>{o.status}</td>
                  <td>{o.createdAt.slice(0, 19).replace("T", " ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="ps-admin-sub">No orders recorded yet.</p>
        )}
      </section>

      {/* RECENT SHOOTS */}
      <section className="ps-admin-card">
        <h2>Recent Shoots ({data?.shoots.length || 0})</h2>
        {data?.shoots.length ? (
          <table className="ps-admin-table">
            <thead>
              <tr>
                <th>Job ID</th>
                <th>Theme</th>
                <th>Aspect</th>
                <th>Engine</th>
                <th>Status</th>
                <th>Est COGS</th>
              </tr>
            </thead>
            <tbody>
              {data.shoots.map((j) => (
                <tr key={j.id}>
                  <td><code>{j.id}</code></td>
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
          <p className="ps-admin-sub">No shoots recorded yet.</p>
        )}
      </section>

      {/* LIVE EVENT STREAM */}
      <section className="ps-admin-card">
        <h2>Recent Visitor Events ({a?.recentEvents.length || 0})</h2>
        {a?.recentEvents.length ? (
          <table className="ps-admin-table">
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
              {a.recentEvents.map((ev) => (
                <tr key={ev.id}>
                  <td><code>{ev.createdAt.slice(11, 19)}</code></td>
                  <td><span className="ps-admin-pill">{ev.event}</span></td>
                  <td><code>{ev.visitorId.slice(0, 10)}</code></td>
                  <td>{ev.path}</td>
                  <td><code>{ev.meta ? JSON.stringify(ev.meta) : "-"}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="ps-admin-sub">No events captured yet. Visit / to generate your first live event.</p>
        )}
      </section>
    </main>
  );
}
