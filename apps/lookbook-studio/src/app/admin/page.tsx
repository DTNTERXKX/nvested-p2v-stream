"use client";

import { useEffect, useState } from "react";

interface AdminPayload {
  engines: {
    lockedImageEngine: string;
    lockedVideoEngine: string;
    gemini: { available: boolean; keySource: string; imageModel: string };
    higgsfield: { available: boolean; keySource: string; videoModel: string };
    simpligen: { available: boolean; engineRunning: boolean; presetId: string };
  };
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

  return (
    <main className="lb-shell">
      <header className="lb-topbar">
        <div>
          <div className="lb-brand">RunwayLoom · Internal Admin</div>
          <div style={{ fontSize: 12, opacity: 0.7 }}>
            NVESTED REALITY LLC · Internal Ops Only (Not Linked From Public Storefront)
          </div>
        </div>
        <button type="button" className="secondary" onClick={() => void load()}>
          Refresh Telemetry
        </button>
      </header>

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
    </main>
  );
}
