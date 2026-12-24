"use client";

import { useEffect, useRef, useState } from "react";
import type { AudioTrackOption, PricingTier } from "@p2v/core";

interface PublicTemplate {
  id: string;
  title: string;
  tagline: string;
  priceDisplay: string;
  accentHex: string;
  isHookMatrix: boolean;
}

interface PublicOrder {
  id: string;
  planId: string;
  planName: string;
  maxClips: number;
  status: string;
  createdAt: string;
}

interface PublicShoot {
  id: string;
  templateId: string;
  status: string;
  aspectRatio: "9:16" | "16:9";
  candidateStills: Array<{
    id: string;
    angleLabel: string;
    publicUrl: string;
    approved: boolean;
  }>;
  approvedStillIds: string[];
  pendingCount: number;
  completedCount: number;
  assembly?: {
    publicUrl: string;
    durationSec: number;
    resolution: string;
    hookVariants?: Array<{ hookLabel: string; publicUrl: string }>;
  };
}

interface PublicState {
  templates: PublicTemplate[];
  pricing: PricingTier[];
  audioTracks: AudioTrackOption[];
  subjects: Array<{
    id: string;
    name: string;
    skuCode?: string;
    brandTalentName?: string;
    photoCount: number;
  }>;
  orders: PublicOrder[];
  shoots: PublicShoot[];
}

interface UploadedPhoto {
  filename: string;
  mimeType: string;
  dataUrl: string;
}

const SHOWCASE_SLIDES = [
  {
    id: "b2b-crosswalk-stride",
    img: "/showcase/b2b-crosswalk-stride.jpg",
    label: "Look 01 · SoHo Crosswalk Stride",
    meta: "50MM GIMBAL · DAYLIGHT"
  },
  {
    id: "b2b-studio-strobe",
    img: "/showcase/b2b-studio-strobe.jpg",
    label: "Look 02 · Paris Atelier Strobe",
    meta: "85MM MEDIUM FORMAT · CYCLORAMA"
  },
  {
    id: "b2b-macro-texture",
    img: "/showcase/b2b-macro-texture.jpg",
    label: "Look 03 · Macro Fabric & Hardware",
    meta: "100MM MACRO · RAKING LIGHT"
  },
  {
    id: "b2b-3hook-matrix",
    img: "/showcase/b2b-3hook-matrix.jpg",
    label: "Look 04 · 3-Hook Paid Social Matrix",
    meta: "9:16 AD SAFE · CONVERSION CUT"
  }
];

const STUDIO_STATUS = [
  "Steaming garment drape and calibrating editorial studio lighting...",
  "Directing runway stride and camera tracking across approved looks...",
  "Mastering broadcast campaign score and clean commercial pacing...",
  "Packaging your HD collection master and paid-social ad hooks..."
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export default function RunwayLoomProdPage() {
  const [state, setState] = useState<PublicState | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [heroMuted, setHeroMuted] = useState(true);
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);

  const [selectedTemplateId, setSelectedTemplateId] = useState("b2b-crosswalk-stride");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9">("9:16");
  const [selectedPlanId, setSelectedPlanId] = useState("b2b-growth");
  const [selectedAudioTrack, setSelectedAudioTrack] = useState("ad_pulse_bed.mp3");

  const [paidOrderId, setPaidOrderId] = useState("");
  const [maxClipsAllowed, setMaxClipsAllowed] = useState(6);

  const [skuName, setSkuName] = useState("");
  const [skuCode, setSkuCode] = useState("");
  const [talentName, setTalentName] = useState("");
  const [garmentNotes, setGarmentNotes] = useState("");
  const [uploadedPhotos, setUploadedPhotos] = useState<UploadedPhoto[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeJobId, setActiveJobId] = useState("");
  const [selectedStills, setSelectedStills] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusIdx, setStatusIdx] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  async function refresh() {
    const res = await fetch("/api/state", { cache: "no-store" });
    const data = (await res.json()) as PublicState;
    setState(data);

    if (typeof window !== "undefined") {
      const search = new URLSearchParams(window.location.search);
      const urlOrder = search.get("order_id");
      const urlSession = search.get("session_id");
      if (urlOrder && !paidOrderId) {
        const matched = data.orders.find((o) => o.id === urlOrder);
        if (matched && matched.status === "paid") {
          setPaidOrderId(matched.id);
          setMaxClipsAllowed(matched.maxClips);
        } else {
          try {
            const vRes = await fetch("/api/checkout/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ orderId: urlOrder, sessionId: urlSession || undefined })
            });
            if (vRes.ok) {
              const verified = (await vRes.json()) as { order: PublicOrder };
              setPaidOrderId(verified.order.id);
              setMaxClipsAllowed(verified.order.maxClips);
              setNotice(`Plan active! ${verified.order.planName} workspace is unlocked.`);
            }
          } catch {
            // Keep locked
          }
        }
      }
    }

    if (!activeJobId && data.shoots[0]) {
      setActiveJobId(data.shoots[0].id);
      setSelectedStills(data.shoots[0].approvedStillIds);
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeJob = state?.shoots.find((s) => s.id === activeJobId) || state?.shoots[0];
  const isAnimating = Boolean(isSubmitting || activeJob?.status === "rendering_motion");

  useEffect(() => {
    if (!isAnimating) {
      setElapsedSec(0);
      return;
    }
    const secTimer = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    const msgTimer = window.setInterval(
      () => setStatusIdx((i) => (i + 1) % STUDIO_STATUS.length),
      4500
    );
    const syncTimer = window.setInterval(async () => {
      if (!activeJob || activeJob.status !== "rendering_motion") return;
      try {
        const res = await fetch(`/api/shoots/${activeJob.id}/sync`, { method: "POST" });
        if (res.ok) await refresh();
      } catch {
        // Retry next tick
      }
    }, 8000);
    return () => {
      window.clearInterval(secTimer);
      window.clearInterval(msgTimer);
      window.clearInterval(syncTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAnimating, activeJob?.id, activeJob?.status]);

  async function addFiles(fileList: FileList | null) {
    if (!fileList) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/")).slice(0, 6);
    const loaded: UploadedPhoto[] = [];
    for (const f of files) {
      loaded.push({
        filename: f.name,
        mimeType: f.type || "image/jpeg",
        dataUrl: await readFileAsDataUrl(f)
      });
    }
    setUploadedPhotos((prev) => [...prev, ...loaded].slice(0, 6));
  }

  async function handleCheckout(planId: string) {
    setBusy(true);
    setSelectedPlanId(planId);
    setNotice("Activating your RunwayLoom atelier workspace...");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.checkout?.mode === "stripe_live" && data.checkout?.checkoutUrl) {
        window.location.href = data.checkout.checkoutUrl;
        return;
      }
      if (data.checkout?.orderId) {
        setPaidOrderId(data.checkout.orderId);
        setMaxClipsAllowed(planId === "b2b-starter" ? 3 : 6);
        setNotice(`${data.checkout.planName} workspace unlocked! Upload your SKU imagery below.`);
        document.getElementById("step-upload")?.scrollIntoView({ behavior: "smooth" });
        await refresh();
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not start checkout.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateShoot(e: React.FormEvent) {
    e.preventDefault();
    if (!paidOrderId) {
      setNotice("Please activate a RunwayLoom plan in Step 3 before shooting SKU lookbooks.");
      document.getElementById("step-plans")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (uploadedPhotos.length === 0) {
      setNotice("Please drop at least 1 garment flat-lay or brand talent photo.");
      return;
    }
    setBusy(true);
    setNotice("Shooting your editorial SKU lookbook gallery...");
    try {
      const subRes = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          niche: "lookbook_studio",
          name: skuName.trim() || "Collection Piece",
          skuCode: skuCode.trim() || undefined,
          brandTalentName: talentName.trim() || undefined,
          identityLock:
            garmentNotes.trim() ||
            "Preserve exact garment silhouette, colorway, stitching, and logo placement.",
          photos: uploadedPhotos.map((p, i) => ({
            ...p,
            role: i === 0 ? "garment_flatlay" : "brand_model"
          }))
        })
      });
      const subData = await subRes.json();
      if (!subRes.ok) throw new Error(subData.error);

      const shootRes = await fetch("/api/shoots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: paidOrderId,
          subjectCardId: subData.subject.id,
          templateId: selectedTemplateId,
          aspectRatio
        })
      });
      const shootData = await shootRes.json();
      if (!shootRes.ok) throw new Error(shootData.error);

      setActiveJobId(shootData.shoot.id);
      setSelectedStills(
        shootData.shoot.candidateStills.slice(0, Math.min(3, maxClipsAllowed)).map((s: { id: string }) => s.id)
      );
      setNotice("Editorial lookbook stills ready! Approve your winning frames below to render campaign video.");
      await refresh();
      document.getElementById("step-approve")?.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not generate lookbook stills.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRenderCampaign(jobId: string) {
    if (!paidOrderId) {
      setNotice("Please activate a RunwayLoom plan first.");
      return;
    }
    if (selectedStills.length === 0) {
      setNotice("Select at least 1 approved editorial frame.");
      return;
    }
    setBusy(true);
    setIsSubmitting(true);
    setNotice("Rendering your approved editorial campaign clips...");
    try {
      const appRes = await fetch(`/api/shoots/${jobId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvedStillIds: selectedStills })
      });
      const appData = await appRes.json();
      if (!appRes.ok) throw new Error(appData.error);

      const renRes = await fetch(`/api/shoots/${jobId}/render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: paidOrderId,
          audioTrack: selectedAudioTrack || undefined
        })
      });
      const renData = await renRes.json();
      if (!renRes.ok) throw new Error(renData.error);

      setNotice("Campaign film is rendering — your master cut and ad hooks will appear below automatically.");
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not render campaign video.");
    } finally {
      setBusy(false);
      setIsSubmitting(false);
    }
  }

  function toggleStill(id: string) {
    setSelectedStills((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(0, maxClipsAllowed)
    );
  }

  const activeIsWide = (activeJob?.aspectRatio || aspectRatio) === "16:9";
  const pendingTotal = activeJob?.pendingCount || selectedStills.length || 1;
  const pendingDone = activeJob?.completedCount || 0;
  const progressPct = isAnimating
    ? Math.min(94, Math.max(15, Math.round(((pendingDone + 0.35) / pendingTotal) * 100)))
    : 100;

  return (
    <>
      <div className="rl-ambient-glow" aria-hidden="true" />
      <main className="lb-shell">
        <header className="lb-topbar">
          <div className="lb-brand" style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <img
              src="/brand/runwayloom-emblem.png"
              alt="RunwayLoom monogram"
              width={36}
              height={36}
              style={{
                borderRadius: 8,
                border: "1px solid rgba(216, 180, 108, 0.45)",
                display: "block"
              }}
            />
            <span>RunwayLoom</span>
          </div>
          <nav className="lb-nav">
            <a href="#step-templates">Atelier</a>
            <a href="#step-plans">Membership</a>
            {paidOrderId ? (
              <span className="badge paid">Atelier Active</span>
            ) : (
              <a href="#step-plans">
                <button type="button" className="gold-btn" style={{ padding: "8px 16px", fontSize: 12 }}>
                  Open Atelier
                </button>
              </a>
            )}
          </nav>
        </header>

        {/* Cinematic Editorial Hero */}
        <section className="rl-hero">
          <div style={{ position: "relative", zIndex: 2 }}>
            <span className="rl-hero-eyebrow">Editorial Fashion & E-Commerce Cinema</span>
            <h1>
              Weave flat-lays into <em>runway cinema</em> & high-converting ad films.
            </h1>
            <p>
              Drop a garment flat-lay, approve every silhouette, fold, and fabric sheen before motion
              begins, and export campaign-ready 9:16 paid social ads or 16:9 collection films in minutes.
            </p>
            <div style={{ marginTop: 26, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <a href="#step-templates">
                <button type="button" className="gold-btn">
                  Explore Editorial Formats
                </button>
              </a>
              <a href="#step-plans">
                <button
                  type="button"
                  style={{
                    background: "rgba(255,255,255,0.08)",
                    color: "#fffdf8",
                    border: "1px solid rgba(201,163,91,0.45)"
                  }}
                >
                  View Brand Plans
                </button>
              </a>
            </div>
            <div className="lb-pill-row">
              <span className="lb-pill">Approve every SKU angle first</span>
              <span className="lb-pill">3-Hook Paid Social Matrix</span>
              <span className="lb-pill">Full commercial ad rights</span>
            </div>
          </div>

          <div className="rl-cinema-stage">
            <video
              ref={heroVideoRef}
              autoPlay
              muted={heroMuted}
              loop
              playsInline
              poster="/showcase/b2b-crosswalk-stride.jpg"
              src="/media/hero-sizzle.mp4"
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
            <div className="rl-hud-corners" />
            <div className="rl-hud-top">
              <span>
                <span className="rl-rec-dot" />
                ATELIER REEL · REAL SAMPLE
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = !heroMuted;
                  setHeroMuted(next);
                  if (heroVideoRef.current) {
                    heroVideoRef.current.muted = next;
                    if (!next) void heroVideoRef.current.play();
                  }
                }}
                style={{
                  padding: "5px 12px",
                  fontSize: 11,
                  background: "rgba(11, 12, 16, 0.85)",
                  color: "#f3e4c2",
                  border: "1px solid rgba(201, 163, 91, 0.6)"
                }}
              >
                {heroMuted ? "🔇 Tap for Sound" : "🔊 Sound On"}
              </button>
            </div>
          </div>
        </section>

        {/* Infinite Runway Marquee */}
        <div className="rl-marquee-wrap" aria-hidden="true">
          <div className="rl-marquee-track">
            <span>EDITORIAL LOOKBOOK FILMS</span>
            <span>·</span>
            <span>3-HOOK PAID SOCIAL MATRIX</span>
            <span>·</span>
            <span>EXACT FABRIC DRAPE & SILHOUETTE LOCK</span>
            <span>·</span>
            <span>SHOPIFY PDP & META AD READY</span>
            <span>·</span>
            <span>ZERO STUDIO RENTALS</span>
            <span>·</span>
            <span>EDITORIAL LOOKBOOK FILMS</span>
            <span>·</span>
            <span>3-HOOK PAID SOCIAL MATRIX</span>
            <span>·</span>
            <span>EXACT FABRIC DRAPE & SILHOUETTE LOCK</span>
            <span>·</span>
            <span>SHOPIFY PDP & META AD READY</span>
            <span>·</span>
            <span>ZERO STUDIO RENTALS</span>
          </div>
        </div>

        {notice && <div className="lb-status">{notice}</div>}

        {/* STEP 1 */}
        <section id="step-templates" className="lb-card">
          <span className="lb-eyebrow">Step 01 · Direction</span>
          <h2>Select Your Editorial Shoot Format</h2>
          <p className="lb-sub">
            Engineered for luxury storefronts, streetwear drops, and high-ROAS Meta & TikTok acquisition.
          </p>
          <div className="lb-grid-2">
            {state?.templates.map((tpl) => (
              <button
                type="button"
                key={tpl.id}
                className={`lb-template-card ${selectedTemplateId === tpl.id ? "active" : ""}`}
                onClick={() => setSelectedTemplateId(tpl.id)}
              >
                <div className="lb-template-img">
                  <img src={`/showcase/${tpl.id}.jpg`} alt={tpl.title} />
                </div>
                <div className="lb-template-body">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 22 }}>
                      {tpl.title}
                    </span>
                    {tpl.isHookMatrix && <span className="badge warm">3-Hook Matrix</span>}
                  </div>
                  <div style={{ fontSize: 13.5, color: "var(--muted)", marginTop: 4 }}>{tpl.tagline}</div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* STEP 2 */}
        <section className="lb-card">
          <span className="lb-eyebrow">Step 02 · Framing</span>
          <h2>Choose Paid Social Vertical or Widescreen Collection Film</h2>
          <div className="lb-grid-2">
            <button
              type="button"
              className={`lb-template-card ${aspectRatio === "9:16" ? "active" : ""}`}
              style={{ padding: 18 }}
              onClick={() => setAspectRatio("9:16")}
            >
              <div className="lb-format-box">
                <div className="lb-frame-tall">9:16</div>
              </div>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 21 }}>
                9:16 Paid Social (Meta, TikTok & Reels)
              </div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 3 }}>
                Mobile-first vertical cinema with clean upper-third ad headline safe zones.
              </div>
            </button>

            <button
              type="button"
              className={`lb-template-card ${aspectRatio === "16:9" ? "active" : ""}`}
              style={{ padding: 18 }}
              onClick={() => setAspectRatio("16:9")}
            >
              <div className="lb-format-box">
                <div className="lb-frame-wide">16:9 Cinema</div>
              </div>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 21 }}>
                16:9 Homepage Hero & Collection Film
              </div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 3 }}>
                Widescreen editorial framing built for luxury web banners, press kits, and showrooms.
              </div>
            </button>
          </div>
        </section>

        {/* STEP 3 */}
        <section id="step-plans" className="lb-card">
          <span className="lb-eyebrow">Step 03 · Soundtrack & Atelier Membership</span>
          <h2>Preview Campaign Score & Activate Workspace</h2>
          <div
            style={{
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
              alignItems: "center",
              marginBottom: 22,
              padding: "14px 18px",
              borderRadius: 16,
              background: "var(--ivory-warm)",
              border: "1px solid var(--line)"
            }}
          >
            <strong style={{ fontSize: 13.5, letterSpacing: "0.04em", textTransform: "uppercase" }}>
              Campaign Score:
            </strong>
            <select
              style={{ width: "auto", minWidth: 240 }}
              value={selectedAudioTrack}
              onChange={(e) => setSelectedAudioTrack(e.target.value)}
            >
              {state?.audioTracks.map((t) => (
                <option key={t.id} value={t.filename}>
                  {t.label}
                </option>
              ))}
            </select>
            {selectedAudioTrack && (
              <audio
                key={selectedAudioTrack}
                controls
                preload="metadata"
                style={{ height: 36 }}
                src={`/api/audio/${encodeURIComponent(selectedAudioTrack)}`}
              />
            )}
          </div>

          <div className="lb-grid-3">
            {state?.pricing.map((tier) => (
              <div
                key={tier.id}
                className={`lb-plan-card ${selectedPlanId === tier.id ? "selected" : ""}`}
              >
                <div>
                  <div className="lb-plan-header">
                    <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 26 }}>
                      {tier.name}
                    </h3>
                    {tier.badge && <span className="badge warm">{tier.badge}</span>}
                  </div>
                  <div className="lb-plan-price">{tier.priceLabel}</div>
                  <ul style={{ paddingLeft: 18, margin: "0 0 20px", fontSize: 13.5, color: "var(--muted)" }}>
                    {tier.features.map((f) => (
                      <li key={f} style={{ marginBottom: 6 }}>
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
                <button type="button" disabled={busy} onClick={() => handleCheckout(tier.id)}>
                  {paidOrderId && selectedPlanId === tier.id
                    ? "Atelier Active ✓"
                    : `Activate ${tier.name}`}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* STEP 4 */}
        <section id="step-upload" className="lb-card">
          <span className="lb-eyebrow">Step 04 · Garment & Talent Intake</span>
          <h2>Upload SKU Flat-Lays & Brand Talent</h2>
          <p className="lb-sub">
            {paidOrderId
              ? "Your atelier is active — drop your SKU photography below to shoot your editorial gallery."
              : "Activate a Brand Plan above first to unlock SKU lookbook shoots."}
          </p>

          <form onSubmit={handleCreateShoot}>
            <div className="lb-grid-3">
              <div>
                <label>Product / SKU Name</label>
                <input
                  placeholder="e.g., Heavyweight Boxy Hoodie — Slate"
                  value={skuName}
                  onChange={(e) => setSkuName(e.target.value)}
                />
              </div>
              <div>
                <label>SKU Code (Optional)</label>
                <input
                  placeholder="e.g., SKU-HD-480-SLT"
                  value={skuCode}
                  onChange={(e) => setSkuCode(e.target.value)}
                />
              </div>
              <div>
                <label>Fit & Talent Direction (Optional)</label>
                <input
                  placeholder="e.g., Architectural drop shoulder, editorial drape"
                  value={talentName}
                  onChange={(e) => setTalentName(e.target.value)}
                />
              </div>
            </div>

            <label>Garment Details to Preserve</label>
            <input
              placeholder="e.g., 480gsm washed slate cotton, tonal chest crest, brushed brass zipper"
              value={garmentNotes}
              onChange={(e) => setGarmentNotes(e.target.value)}
            />

            <label>SKU & Talent Images (Drag & Drop or Click)</label>
            <div
              className={`lb-dropzone ${isDragging ? "dragging" : ""}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void addFiles(e.dataTransfer.files);
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => void addFiles(e.target.files)}
              />
              <strong>Drop flat-lay or lookbook reference imagery here</strong>
              <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 4 }}>
                Upload up to 6 high-res PNG/JPG product shots for exact cut, drape, and print fidelity.
              </div>
            </div>

            {uploadedPhotos.length > 0 && (
              <div className="lb-thumbs">
                {uploadedPhotos.map((p, idx) => (
                  <div key={`${p.filename}-${idx}`} className="lb-thumb">
                    <img src={p.dataUrl} alt={p.filename} />
                    <button
                      type="button"
                      onClick={() => setUploadedPhotos((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: 20 }}>
              <button type="submit" disabled={busy || !paidOrderId || uploadedPhotos.length === 0}>
                {busy ? "Shooting Editorial Gallery..." : "Generate Editorial Lookbook Stills"}
              </button>
            </div>
          </form>
        </section>

        {/* STEP 5 */}
        {activeJob && (
          <section id="step-approve" className="lb-card">
            <span className="lb-eyebrow">Step 05 · Creative Approval & Campaign Export</span>
            <h2>Approve Winning Frames & Render Campaign Film</h2>
            <p className="lb-sub">
              Select up to {maxClipsAllowed} approved SKU frames below, then render your commercial cut.
            </p>

            <div className="lb-still-grid">
              {activeJob.candidateStills.map((st) => {
                const isSelected = selectedStills.includes(st.id);
                return (
                  <button
                    type="button"
                    key={st.id}
                    className={`lb-still-tile ${activeIsWide ? "wide" : ""} ${isSelected ? "selected" : ""}`}
                    onClick={() => toggleStill(st.id)}
                  >
                    <img src={st.publicUrl} alt={st.angleLabel} />
                    <div className="lb-still-meta">
                      <strong>{isSelected ? "APPROVED · " : ""}</strong>
                      {st.angleLabel}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={busy || !paidOrderId || selectedStills.length === 0}
              onClick={() => handleRenderCampaign(activeJob.id)}
            >
              {busy ? "Starting Campaign Render..." : `Render ${selectedStills.length} Approved Look(s)`}
            </button>

            {isAnimating ? (
              <div style={{ marginTop: 20 }}>
                <div className="lb-placeholder">
                  <div className="lb-spinner" />
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{STUDIO_STATUS[statusIdx]}</div>
                  <div className="lb-progress">
                    <div style={{ width: `${progressPct}%` }} />
                  </div>
                  <div style={{ fontSize: 12.5, opacity: 0.78 }}>
                    {pendingDone}/{pendingTotal} clip(s) ready · Elapsed {elapsedSec}s
                  </div>
                </div>
              </div>
            ) : (
              activeJob.assembly && (
                <div style={{ marginTop: 22, display: "flex", gap: 24, flexWrap: "wrap", alignItems: "flex-start" }}>
                  <video
                    controls
                    playsInline
                    style={{
                      width: activeIsWide ? "min(100%, 560px)" : "min(100%, 300px)",
                      borderRadius: 16,
                      border: "1px solid var(--line)"
                    }}
                    src={activeJob.assembly.publicUrl}
                  />
                  <div>
                    <h3 style={{ marginTop: 0, fontFamily: "var(--font-display)", fontSize: 28 }}>
                      Campaign Master Ready
                    </h3>
                    <p style={{ color: "var(--muted)", fontSize: 14 }}>
                      HD ({activeJob.assembly.resolution}) · {activeJob.assembly.durationSec}s broadcast-mixed master.
                    </p>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <a href={activeJob.assembly.publicUrl} download>
                        <button type="button" className="gold-btn">Download Master MP4</button>
                      </a>
                      {activeJob.assembly.hookVariants?.map((hv) => (
                        <a key={hv.hookLabel} href={hv.publicUrl} download>
                          <button type="button" className="secondary">
                            Download {hv.hookLabel}
                          </button>
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              )
            )}
          </section>
        )}

        <footer className="lb-footer">
          An <strong>NVESTED REALITY LLC</strong> product · © 2026 NVESTED REALITY LLC. All rights reserved. ·
          Support: <a href="mailto:admin@Nvestedreality.com">admin@Nvestedreality.com</a>
        </footer>
      </main>
    </>
  );
}
