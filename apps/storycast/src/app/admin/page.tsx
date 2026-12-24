"use client";

import { useEffect, useState } from "react";

interface AdminPayload {
  engines: {
    lockedImageEngine: string;
    lockedVideoEngine: string;
    gemini: { available: boolean; keySource: string; imageModel: string };
    higgsfield: { available: boolean; keySource: string; videoModel: string };
    simpligen: { available: boolean; engineRunning: boolean; presetId: string };
    lulu?: { available: boolean; sandbox: boolean; contactEmail: string; podPackageId: string; keySource: string };
  };
  plateMap: Record<string, boolean>;
  orders: Array<{
    id: string;
    planName: string;
    amountCents: number;
    mode: string;
    status: string;
    createdAt: string;
  }>;
  subjects: Array<{
    id: string;
    name: string;
    characterSheetUrl?: string;
    photos: Array<{ filename: string }>;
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

export default function StoryCastAdminPage() {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [authError, setAuthError] = useState<string>("");

  async function load() {
    setAuthError("");
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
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
      <main className="story-shell">
        <section className="section-card">
          <h2>Internal Ops Restricted</h2>
          <p className="section-sub">{authError}</p>
        </section>
      </main>
    );
  }

  return (
    <main className="story-shell">
      <header className="topbar">
        <div>
          <div className="brand">
            <img
              src="/brand/casualmemories-mark.svg"
              alt=""
              className="brand-mark"
              width={36}
              height={36}
            />
            <span className="brand-wordmark">
              Casual<span className="brand-wordmark-accent">Memories</span> · Internal Admin
            </span>
          </div>
          <div style={{ fontSize: 12, opacity: 0.78, marginTop: 4 }}>
            NVESTED REALITY LLC · Internal Ops Only (Not Linked From Public Storefront)
          </div>
        </div>
        <button type="button" className="secondary" onClick={() => void load()}>
          Refresh Telemetry
        </button>
      </header>

      <section className="section-card">
        <h2>Locked Production Engines</h2>
        <div className="faq-grid">
          <div className="faq-item">
            <h4>Stage 1B & 2 · Image Engine</h4>
            <p>
              <strong>{data?.engines.lockedImageEngine || "Loading..."}</strong>
              <br />
              Status: {data?.engines.gemini.available ? `READY (${data.engines.gemini.keySource})` : "MISSING KEY"}
            </p>
          </div>
          <div className="faq-item">
            <h4>Stage 3 · Video Engine</h4>
            <p>
              <strong>{data?.engines.lockedVideoEngine || "Loading..."}</strong>
              <br />
              Status: {data?.engines.higgsfield.available ? `READY (${data.engines.higgsfield.keySource})` : "MISSING KEY"}
            </p>
          </div>
          <div className="faq-item">
            <h4>Local Fallback · SimpliGen</h4>
            <p>
              <strong>{data?.engines.simpligen.presetId || "LTX 2.5"}</strong>
              <br />
              Status: {data?.engines.simpligen.available ? "ONLINE (Local GPU)" : "OFFLINE"}
            </p>
          </div>
          <div className="faq-item">
            <h4>Hardcover Print · Lulu API</h4>
            <p>
              <strong>{data?.engines.lulu?.contactEmail || "admin@nvestedreality.com"}</strong>
              <br />
              SKU: {data?.engines.lulu?.podPackageId || "0850X0850FCPRECW080CW444MXX"}
              <br />
              Status: {data?.engines.lulu?.available ? `READY (${data.engines.lulu.sandbox ? "sandbox" : "live"})` : "AWAITING LULU_CLIENT_KEY / SECRET"}
            </p>
          </div>
        </div>
      </section>

      <section className="section-card">
        <h2>Premade Studio Location Plates ({Object.keys(data?.plateMap || {}).length})</h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {Object.entries(data?.plateMap || {}).map(([id, locked]) => (
            <span key={id} className={`badge ${locked ? "paid" : "warm"}`}>
              {id}: {locked ? "PLATE LOCKED" : "MISSING"}
            </span>
          ))}
        </div>
      </section>

      <section className="section-card">
        <h2>Paid Orders ({data?.orders.length || 0})</h2>
        {data?.orders.length ? (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
                <th style={{ padding: 8 }}>Order ID</th>
                <th style={{ padding: 8 }}>Bundle</th>
                <th style={{ padding: 8 }}>Amount</th>
                <th style={{ padding: 8 }}>Mode</th>
                <th style={{ padding: 8 }}>Created</th>
              </tr>
            </thead>
            <tbody>
              {data.orders.map((o) => (
                <tr key={o.id} style={{ borderBottom: "1px solid var(--line)" }}>
                  <td style={{ padding: 8 }}>{o.id}</td>
                  <td style={{ padding: 8 }}>{o.planName}</td>
                  <td style={{ padding: 8 }}>${(o.amountCents / 100).toFixed(2)}</td>
                  <td style={{ padding: 8 }}>{o.mode}</td>
                  <td style={{ padding: 8 }}>{o.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="section-sub">No paid orders recorded yet.</p>
        )}
      </section>

      <section className="section-card">
        <h2>Recent Render Jobs ({data?.shoots.length || 0})</h2>
        {data?.shoots.length ? (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid var(--line)" }}>
                <th style={{ padding: 8 }}>Job ID</th>
                <th style={{ padding: 8 }}>Theme</th>
                <th style={{ padding: 8 }}>Aspect</th>
                <th style={{ padding: 8 }}>Engine</th>
                <th style={{ padding: 8 }}>Status</th>
                <th style={{ padding: 8 }}>Est COGS</th>
              </tr>
            </thead>
            <tbody>
              {data.shoots.map((j) => (
                <tr key={j.id} style={{ borderBottom: "1px solid var(--line)" }}>
                  <td style={{ padding: 8 }}>{j.id}</td>
                  <td style={{ padding: 8 }}>{j.templateId}</td>
                  <td style={{ padding: 8 }}>{j.aspectRatio || "16:9"}</td>
                  <td style={{ padding: 8 }}>{j.provider}</td>
                  <td style={{ padding: 8 }}>{j.status}</td>
                  <td style={{ padding: 8 }}>${j.estimatedCogsUsd.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="section-sub">No shoots recorded yet.</p>
        )}
      </section>
    </main>
  );
}
