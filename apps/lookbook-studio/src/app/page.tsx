"use client";

import { useEffect, useRef, useState } from "react";
import type { AudioTrackOption, PricingTier } from "@p2v/core";
import RunwayStage3D from "../components/RunwayStage3D";
import { trackRunwayEvent } from "../components/AnalyticsScripts";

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

const RUNWAY_LOOKS = [
  {
    id: "b2b-crosswalk-stride",
    num: "LOOK 01",
    title: "SoHo Crosswalk Stride",
    spec: "50MM GIMBAL · NATURAL DAYLIGHT",
    desc: "Fluid editorial street walk showcasing garment drape, lapel flow, and real movement.",
    img: "/showcase/b2b-crosswalk-stride.jpg"
  },
  {
    id: "b2b-studio-strobe",
    num: "LOOK 02",
    title: "Paris Atelier Strobe",
    spec: "85MM MEDIUM FORMAT · CYCLORAMA",
    desc: "High-fashion seamless cove lighting with crisp key-light flashes and couture stillness.",
    img: "/showcase/b2b-studio-strobe.jpg"
  },
  {
    id: "b2b-macro-texture",
    num: "LOOK 03",
    title: "Macro Fabric & Hardware",
    spec: "100MM MACRO · RAKING LIGHT",
    desc: "Tactile close-ups of wool weave, silk sheen, stitching, and brushed brass hardware.",
    img: "/showcase/b2b-macro-texture.jpg"
  },
  {
    id: "b2b-3hook-matrix",
    num: "LOOK 04",
    title: "3-Hook Paid Social Matrix",
    spec: "9:16 AD SAFE · CONVERSION CUT",
    desc: "Three distinct 3-second scroll-stopping openers exported from one approved shoot.",
    img: "/showcase/b2b-3hook-matrix.jpg"
  }
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function playShutterClick() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const bufferSize = Math.floor(ctx.sampleRate * 0.045);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.18));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 2400;
    const gain = ctx.createGain();
    gain.gain.value = 0.12;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    setTimeout(() => void ctx.close(), 120);
  } catch {
    // Ignore audio context restriction
  }
}

export default function RunwayLoomMasterpiecePage() {
  const [state, setState] = useState<PublicState | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  // Fashion show stage controls (-1 = live runway film center stage; 0..3 = selected look glides to forefront)
  const [activeLookIdx, setActiveLookIdx] = useState(-1);
  const [flashPulse, setFlashPulse] = useState(0);
  const [strobeFiring, setStrobeFiring] = useState(false);
  const [showAudioOn, setShowAudioOn] = useState(false);
  const showAudioRef = useRef<HTMLAudioElement | null>(null);

  // Atelier studio state
  const [selectedTemplateId, setSelectedTemplateId] = useState("b2b-crosswalk-stride");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9">("9:16");
  const [selectedAudioTrack, setSelectedAudioTrack] = useState("ad_pulse_bed.mp3");
  const [paidOrderId, setPaidOrderId] = useState("");
  const [maxClipsAllowed, setMaxClipsAllowed] = useState(6);

  const [collectionName, setCollectionName] = useState("");
  const [skuCode, setSkuCode] = useState("");
  const [talentName, setTalentName] = useState("");
  const [garmentNotes, setGarmentNotes] = useState("");
  const [uploadedPhotos, setUploadedPhotos] = useState<UploadedPhoto[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeJobId, setActiveJobId] = useState("");
  const [selectedStills, setSelectedStills] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
              trackRunwayEvent("checkout_complete", {
                orderId: verified.order.id,
                planId: verified.order.planId
              });
              setNotice(`Atelier Pass active (${verified.order.planName}). Drop your garment flat-lays below.`);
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

  const activeJob = state?.shoots.find((j) => j.id === activeJobId) || state?.shoots[0];
  const isAnimating = isSubmitting || activeJob?.status === "rendering_motion";

  useEffect(() => {
    if (!activeJob || activeJob.status !== "rendering_motion") return;
    const poller = setInterval(async () => {
      try {
        const res = await fetch(`/api/shoots/${activeJob.id}/sync`, { method: "POST" });
        if (!res.ok) return;
        const data = await res.json();
        if (data.shoot?.status === "assembled") {
          setNotice("Your RunwayLoom campaign film is mastered and ready to download.");
        }
        await refresh();
      } catch {
        // Keep checking
      }
    }, 8000);
    return () => clearInterval(poller);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeJob?.id, activeJob?.status]);

  function triggerVisualStrobe(withClick = false) {
    setStrobeFiring(true);
    setTimeout(() => setStrobeFiring(false), 110);
    if (withClick && showAudioOn) {
      playShutterClick();
    }
  }

  function handleManualStrobe() {
    setFlashPulse((n) => n + 1);
    triggerVisualStrobe(true);
  }

  function toggleShowSound() {
    const audio = showAudioRef.current;
    if (!audio) return;
    if (showAudioOn) {
      audio.pause();
      setShowAudioOn(false);
      trackRunwayEvent("audio_toggle", { state: "off" });
    } else {
      audio.volume = 0.42;
      void audio.play().catch(() => {});
      setShowAudioOn(true);
      playShutterClick();
      trackRunwayEvent("audio_toggle", { state: "on" });
    }
  }

  async function ingestFiles(fileList: FileList | File[]) {
    const images = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) {
      setNotice("Drop PNG, JPG, or WEBP garment flat-lays or lookbook photos.");
      return;
    }
    const decoded = await Promise.all(
      images.slice(0, 6).map(async (file) => ({
        filename: file.name,
        mimeType: file.type || "image/png",
        dataUrl: await readFileAsDataUrl(file)
      }))
    );
    setUploadedPhotos((prev) => [...prev, ...decoded].slice(0, 6));
    setNotice(`Staged ${decoded.length} garment reference(s) in the Atelier.`);
  }

  async function handleCheckout(planId: string) {
    setBusy(true);
    setNotice("Opening secure RunwayLoom Atelier checkout...");
    trackRunwayEvent("checkout_start", { planId });
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.checkout.mode === "stripe_live" && data.checkout.checkoutUrl) {
        window.location.href = data.checkout.checkoutUrl;
        return;
      }
      if (data.checkout.orderId) {
        setPaidOrderId(data.checkout.orderId);
        setMaxClipsAllowed(planId === "b2b-starter" ? 3 : 6);
        setNotice(`Atelier Pass unlocked (${data.checkout.planName}). Drop your garment photos to shoot.`);
        await refresh();
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not open checkout.");
    } finally {
      setBusy(false);
    }
  }

  async function handleShootCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!paidOrderId) {
      setNotice("Activate an Atelier Membership Pass on the left to shoot your campaign.");
      document.getElementById("atelier-studio")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (uploadedPhotos.length === 0) {
      setNotice("Drop at least one garment flat-lay or product photo first.");
      return;
    }
    setBusy(true);
    setNotice("Shooting editorial contact sheet stills — verifying silhouette & fabric drape...");
    try {
      const subjRes = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: collectionName.trim() || "Autumn Collection",
          skuCode: skuCode.trim() || undefined,
          brandTalentName: talentName.trim() || undefined,
          identityLock:
            garmentNotes.trim() ||
            "Exact garment cut, fabric weave, color tone, and hardware matching the uploaded flat-lay",
          photos: uploadedPhotos.map((p, idx) => ({
            filename: p.filename,
            mimeType: p.mimeType,
            dataUrl: p.dataUrl,
            role: idx === 0 ? "garment_flatlay" : "brand_model"
          }))
        })
      });
      const subjData = await subjRes.json();
      if (!subjRes.ok) throw new Error(subjData.error);

      const shootRes = await fetch("/api/shoots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: paidOrderId,
          subjectCardId: subjData.subject.id,
          templateId: selectedTemplateId,
          aspectRatio
        })
      });
      const shootData = await shootRes.json();
      if (!shootRes.ok) throw new Error(shootData.error);

      setActiveJobId(shootData.shoot.id);
      setSelectedStills(
        shootData.shoot.candidateStills.slice(0, maxClipsAllowed).map((s: { id: string }) => s.id)
      );
      trackRunwayEvent("shoot_created", { templateId: selectedTemplateId, aspectRatio });
      setNotice("Contact sheet ready below — approve your favorite frames before motion renders.");
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not shoot contact sheet.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRenderCampaign() {
    if (!activeJob || selectedStills.length === 0) return;
    setBusy(true);
    setIsSubmitting(true);
    setNotice("Directing runway motion and mastering campaign audio...");
    try {
      const appRes = await fetch(`/api/shoots/${activeJob.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvedStillIds: selectedStills })
      });
      if (!appRes.ok) throw new Error((await appRes.json()).error);

      const renRes = await fetch(`/api/shoots/${activeJob.id}/render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: paidOrderId,
          audioTrack: selectedAudioTrack || undefined
        })
      });
      if (!renRes.ok) throw new Error((await renRes.json()).error);

      trackRunwayEvent("render_started", { jobId: activeJob.id, stills: selectedStills.length });
      setNotice("Runway film rendering — your HD master and 3-hook ad cuts will appear below automatically.");
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not render campaign.");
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

  return (
    <>
      <div className="rl-grain" aria-hidden="true" />
      <audio ref={showAudioRef} src="/api/audio/ad_pulse_bed.mp3" loop preload="none" />

      {/* 1. ARCHITECTURAL MASTHEAD + UNOBSTRUCTED 3D CATWALK STAGE + EDITORIAL HERO DECK */}
      <header className="rl-topbar">
        <a href="#" aria-label="RunwayLoom Home" style={{ display: "inline-flex", alignItems: "center" }}>
          <img
            src="/brand/runwayloom-logo.svg"
            alt="RunwayLoom"
            height={36}
            style={{ display: "block", width: "auto" }}
          />
        </a>
        <nav className="rl-nav">
          <a href="#editorial-lookbook">Lookbook</a>
          <a href="#atelier-studio">Backstage Studio</a>
          <button type="button" className="rl-btn-ghost" onClick={handleManualStrobe}>
            Flash Strobe
          </button>
          <button type="button" className="rl-btn-gold" onClick={toggleShowSound}>
            {showAudioOn ? "Show Audio: Live" : "Enter Show · Sound On"}
          </button>
        </nav>
      </header>

      <section className="rl-stage-hero" aria-label="RunwayLoom 3D Catwalk Stage">
        {/* Zone A: 100% Unobstructed Interactive 3D Runway Viewport */}
        <div className="rl-stage-viewport">
          <RunwayStage3D
            flashPulse={flashPulse}
            activeLookIndex={activeLookIdx}
            onStrobe={() => triggerVisualStrobe(true)}
          />
          <div className="rl-stage-vignette" aria-hidden="true" />
          <div className={`rl-flash-veil ${strobeFiring ? "firing" : ""}`} aria-hidden="true" />
          <div className="rl-vf-corner rl-vf-tl" aria-hidden="true" />
          <div className="rl-vf-corner rl-vf-tr" aria-hidden="true" />
          <div className="rl-vf-corner rl-vf-bl" aria-hidden="true" />
          <div className="rl-vf-corner rl-vf-br" aria-hidden="true" />

          <div className="rl-hud-strip">
            <span>
              <span className="rl-rec-dot" />
              {activeLookIdx >= 0
                ? `${RUNWAY_LOOKS[activeLookIdx].num} ON STAGE · ${RUNWAY_LOOKS[activeLookIdx].title.toUpperCase()}`
                : "LIVE RUNWAY STAGE · SEAT A1 · 4K 24FPS"}
            </span>
            <span>
              {activeLookIdx >= 0
                ? RUNWAY_LOOKS[activeLookIdx].spec
                : "f/1.8 · 1/500 · ISO 400 · 50MM ANAMORPHIC"}
            </span>
          </div>
        </div>

        {/* Docked Runway Queue Selector Bar — zero overlap with 3D frames */}
        <div className="rl-queue-bar" role="tablist" aria-label="Runway Queue Selector">
          <div className="rl-queue-inner">
            <span className="rl-queue-label">Runway Queue</span>
            <div className="rl-queue-tabs">
              <button
                type="button"
                role="tab"
                aria-selected={activeLookIdx === -1}
                className={`rl-queue-tab ${activeLookIdx === -1 ? "active" : ""}`}
                onClick={() => {
                  setActiveLookIdx(-1);
                  trackRunwayEvent("look_select", { lookId: "live-film" });
                }}
              >
                <strong>LIVE FILM</strong> · Center Stage
              </button>
              {RUNWAY_LOOKS.map((look, idx) => (
                <button
                  key={look.id}
                  type="button"
                  role="tab"
                  aria-selected={activeLookIdx === idx}
                  className={`rl-queue-tab ${activeLookIdx === idx ? "active" : ""}`}
                  onClick={() => {
                    const next = activeLookIdx === idx ? -1 : idx;
                    setActiveLookIdx(next);
                    setSelectedTemplateId(look.id);
                    handleManualStrobe();
                    trackRunwayEvent("look_select", { lookId: next === -1 ? "live-film" : look.id });
                  }}
                >
                  <strong>{look.num}</strong> · {look.title}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Zone B: Dedicated Obsidian Editorial Headline & CTA Deck (100% Contrast, Zero Stage Overlap) */}
        <div className="rl-hero-deck">
          <div className="rl-hero-deck-inner">
            <div className="rl-hero-copy">
              <span className="rl-eyebrow">Autumn / Winter · Digital Couture Cinema</span>
              <h1>
                From flat-lay to <em>front row.</em>
              </h1>
              <p>
                Step inside an upscale Paris photo studio without booking a crew. Upload one garment
                flat-lay, approve every stitch and drape on your contact sheet, and walk out with
                broadcast-mixed runway films and 3-hook paid social ads.
              </p>
            </div>

            <div className="rl-hero-actions">
              <div className="rl-hero-cta-row">
                <a href="#atelier-studio">
                  <button type="button" className="rl-btn-gold">
                    Open Backstage Atelier
                  </button>
                </a>
                <a href="#editorial-lookbook">
                  <button type="button" className="rl-btn-ghost">
                    Inspect 4 Signature Looks
                  </button>
                </a>
              </div>
              <div className="rl-hero-specs">
                <span>Still-First Contact Sheet</span>
                <span>·</span>
                <span>Zero Studio Crew</span>
                <span>·</span>
                <span>3-Hook Paid Social Matrix</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. KINETIC COUTURE TICKER */}
      <div className="rl-ticker" aria-hidden="true">
        <div className="rl-ticker-track">
          <span>FRAME-LOCKED GARMENT ACCURACY</span>
          <span>·</span>
          <span>3-HOOK PAID SOCIAL AD MATRIX</span>
          <span>·</span>
          <span>ZERO STUDIO OR TRAVEL RENTAL</span>
          <span>·</span>
          <span>9:16 REELS &amp; 16:9 COLLECTION FILMS</span>
          <span>·</span>
          <span>BROADCAST -14 LUFS SOUND DESIGN</span>
          <span>·</span>
          <span>FRAME-LOCKED GARMENT ACCURACY</span>
          <span>·</span>
          <span>3-HOOK PAID SOCIAL AD MATRIX</span>
          <span>·</span>
          <span>ZERO STUDIO OR TRAVEL RENTAL</span>
        </div>
      </div>

      {/* 3. WARM ALABASTER PAPER — VOGUE EDITORIAL LOOKBOOK SPREAD */}
      <section id="editorial-lookbook" className="rl-editorial-band">
        <div className="rl-editorial-inner">
          <div className="rl-editorial-header">
            <div>
              <span className="rl-eyebrow" style={{ color: "var(--gold-dim)" }}>
                The Editorial Contact Sheet
              </span>
              <h2>
                Four signature shoots.
                <br />
                Zero plastic AI gloss.
              </h2>
            </div>
            <p>
              Every RunwayLoom campaign begins with a still-first contact sheet. You inspect exact
              fabric texture, collar cut, and hardware sheen before a single frame of video renders —
              eliminating wasted spend and guaranteeing luxury brand fidelity.
            </p>
          </div>

          <div className="rl-contact-grid">
            {RUNWAY_LOOKS.map((look, idx) => (
              <button
                key={look.id}
                type="button"
                className={`rl-look-card ${selectedTemplateId === look.id ? "active" : ""}`}
                onClick={() => {
                  setSelectedTemplateId(look.id);
                  setActiveLookIdx(idx);
                  document.getElementById("atelier-studio")?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <img src={look.img} alt={look.title} />
                <div className="rl-look-card-meta">
                  <div className="rl-look-card-num">
                    {look.num} · {look.spec}
                  </div>
                  <div className="rl-look-card-title">{look.title}</div>
                  <div className="rl-look-card-sub">{look.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. BACKSTAGE ATELIER — FUNCTIONAL PRODUCTION STUDIO */}
      <section id="atelier-studio" className="rl-studio-band">
        <div className="rl-studio-inner">
          <div style={{ marginBottom: 34 }}>
            <span className="rl-eyebrow">Backstage Production Console</span>
            <h2
              style={{
                margin: "8px 0 0",
                fontFamily: "var(--font-display)",
                fontSize: "clamp(34px, 4vw, 52px)",
                fontWeight: 500
              }}
            >
              Shoot Your Next Collection
            </h2>
          </div>

          {notice && <div className="rl-notice">{notice}</div>}

          <div className="rl-studio-grid">
            {/* Left Column: Atelier Membership + Sound + Format */}
            <div className="rl-panel">
              <span className="rl-eyebrow">01 · Atelier Pass</span>
              <h3>Select Production Tier</h3>
              <p style={{ color: "var(--muted)", fontSize: 13.5, marginTop: 0 }}>
                Unlock full commercial rights, 4K contact-sheet proofing, and broadcast-mixed MP4 delivery.
              </p>

              <div style={{ marginTop: 18 }}>
                {(state?.pricing || []).map((tier) => (
                  <div key={tier.id} className="rl-plan-row">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14.5 }}>{tier.name}</div>
                      <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 3 }}>
                        {tier.features.slice(0, 2).join(" · ")}
                      </div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div
                        style={{
                          fontFamily: "var(--font-display)",
                          fontSize: 26,
                          color: "var(--gold)",
                          lineHeight: 1
                        }}
                      >
                        {tier.priceLabel}
                      </div>
                      <button
                        type="button"
                        className="rl-btn-gold"
                        style={{ padding: "8px 14px", fontSize: 10, marginTop: 8 }}
                        disabled={busy}
                        onClick={() => handleCheckout(tier.id)}
                      >
                        {paidOrderId ? "Switch Pass" : "Unlock Pass"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: 22, paddingTop: 18, borderTop: "1px solid var(--line-dark)" }}>
                <label className="rl-field-label">Campaign Aspect Ratio</label>
                <div style={{ display: "flex", gap: 10 }}>
                  {(["9:16", "16:9"] as const).map((ar) => (
                    <button
                      key={ar}
                      type="button"
                      className={aspectRatio === ar ? "rl-btn-gold" : "rl-btn-ghost"}
                      style={{ flex: 1, padding: "10px 12px" }}
                      onClick={() => setAspectRatio(ar)}
                    >
                      {ar === "9:16" ? "9:16 Paid Social" : "16:9 Lookbook Film"}
                    </button>
                  ))}
                </div>

                <label className="rl-field-label">Runway Soundtrack</label>
                <select
                  className="rl-select"
                  value={selectedAudioTrack}
                  onChange={(e) => setSelectedAudioTrack(e.target.value)}
                >
                  {(state?.audioTracks || []).map((tr) => (
                    <option key={tr.id} value={tr.filename}>
                      {tr.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Right Column: Garment Upload + Contact Sheet Approval + Master Player */}
            <div className="rl-panel">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                <div>
                  <span className="rl-eyebrow">02 · Garment Casting</span>
                  <h3>Upload Flat-Lays &amp; Shoot</h3>
                </div>
                {paidOrderId && (
                  <span
                    style={{
                      fontSize: 10.5,
                      letterSpacing: "0.2em",
                      textTransform: "uppercase",
                      color: "var(--gold)",
                      border: "1px solid var(--gold)",
                      padding: "6px 10px"
                    }}
                  >
                    Atelier Active
                  </span>
                )}
              </div>

              <form onSubmit={handleShootCampaign}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label className="rl-field-label">Collection / Garment Title</label>
                    <input
                      className="rl-input"
                      value={collectionName}
                      onChange={(e) => setCollectionName(e.target.value)}
                      placeholder="e.g. Camel Cashmere Overcoat"
                      required
                    />
                  </div>
                  <div>
                    <label className="rl-field-label">SKU / Style Code (Optional)</label>
                    <input
                      className="rl-input"
                      value={skuCode}
                      onChange={(e) => setSkuCode(e.target.value)}
                      placeholder="e.g. AW26-COAT-04"
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label className="rl-field-label">Model / Talent Note (Optional)</label>
                    <input
                      className="rl-input"
                      value={talentName}
                      onChange={(e) => setTalentName(e.target.value)}
                      placeholder="e.g. Editorial runway model, sleek bun"
                    />
                  </div>
                  <div>
                    <label className="rl-field-label">Fabric &amp; Hardware Details</label>
                    <input
                      className="rl-input"
                      value={garmentNotes}
                      onChange={(e) => setGarmentNotes(e.target.value)}
                      placeholder="e.g. Double-breasted horn buttons, matte wool"
                    />
                  </div>
                </div>

                <label className="rl-field-label">Garment Flat-Lay / Reference Photos</label>
                <div
                  className={`rl-dropzone ${isDragging ? "dragging" : ""}`}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (e.dataTransfer.files?.length) void ingestFiles(e.dataTransfer.files);
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                    {uploadedPhotos.length > 0
                      ? `${uploadedPhotos.length} garment reference(s) staged — drop more or click to replace`
                      : "Drag & drop garment flat-lays here, or click to browse"}
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 4 }}>
                    PNG, JPG, WEBP · Clean front/back flat-lays preserve exact drape &amp; stitching
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        void ingestFiles(e.target.files);
                        e.target.value = "";
                      }
                    }}
                  />
                </div>

                <div style={{ marginTop: 18, display: "flex", gap: 12, flexWrap: "wrap" }}>
                  <button type="submit" className="rl-btn-gold" disabled={busy}>
                    {busy ? "Shooting Contact Sheet..." : "Shoot Contact Sheet Stills"}
                  </button>
                </div>
              </form>

              {/* Contact Sheet Approval + Live Render Player */}
              {activeJob && (
                <div style={{ marginTop: 28, paddingTop: 22, borderTop: "1px solid var(--line-dark)" }}>
                  <span className="rl-eyebrow">03 · Frame Approval &amp; Master</span>
                  <div className="rl-stills-grid">
                    {activeJob.candidateStills.map((st) => {
                      const sel = selectedStills.includes(st.id);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          className={`rl-still-card ${sel ? "selected" : ""}`}
                          onClick={() => toggleStill(st.id)}
                        >
                          <img src={st.publicUrl} alt={st.angleLabel} />
                          <div style={{ padding: "8px 10px", fontSize: 11 }}>
                            {sel ? "✓ APPROVED · " : ""}
                            {st.angleLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ marginTop: 18 }}>
                    <button
                      type="button"
                      className="rl-btn-gold"
                      disabled={busy || isAnimating || selectedStills.length === 0}
                      onClick={handleRenderCampaign}
                    >
                      {isAnimating
                        ? "Mastering Runway Film..."
                        : `Approve ${selectedStills.length} Frame(s) & Render Campaign`}
                    </button>
                  </div>

                  {activeJob.assembly && (
                    <div style={{ marginTop: 22 }}>
                      <video
                        controls
                        playsInline
                        src={activeJob.assembly.publicUrl}
                        style={{
                          width: "min(100%, 420px)",
                          border: "1px solid var(--gold)",
                          display: "block"
                        }}
                      />
                      <div style={{ marginTop: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <a href={activeJob.assembly.publicUrl} download>
                          <button type="button" className="rl-btn-gold">
                            Download Master MP4
                          </button>
                        </a>
                        {activeJob.assembly.hookVariants?.map((hv) => (
                          <a key={hv.hookLabel} href={hv.publicUrl} download>
                            <button type="button" className="rl-btn-ghost">
                              {hv.hookLabel}
                            </button>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <footer className="rl-footer">
        <img
          src="/brand/runwayloom-logo.svg"
          alt="RunwayLoom"
          height={26}
          style={{ display: "block", width: "auto", opacity: 0.85 }}
        />
        <div>
          An <strong>NVESTED REALITY LLC</strong> product · © 2026 NVESTED REALITY LLC. All rights reserved. ·
          Support: <a href="mailto:admin@Nvestedreality.com">admin@Nvestedreality.com</a>
        </div>
      </footer>
    </>
  );
}
