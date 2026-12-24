"use client";

import { useEffect, useRef, useState } from "react";
import type { AudioTrackOption, PricingTier } from "@p2v/core";

interface PublicTemplate {
  id: string;
  niche: string;
  title: string;
  tagline: string;
  priceDisplay: string;
  accentHex: string;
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
  };
}

interface PublicState {
  templates: PublicTemplate[];
  pricing: PricingTier[];
  audioTracks: AudioTrackOption[];
  subjects: Array<{ id: string; name: string; niche: string; photoCount: number }>;
  orders: PublicOrder[];
  shoots: PublicShoot[];
}

interface UploadedPhoto {
  filename: string;
  mimeType: string;
  dataUrl: string;
}

const POSTER_SLIDES = [
  { id: "b2c-pet-detective", img: "/showcase/b2c-pet-detective.jpg", label: "Grand Budapest Pet Detective" },
  { id: "b2c-vogue-pet", img: "/showcase/b2c-vogue-pet.jpg", label: "Vogue Runway Pet" },
  { id: "b2c-save-the-date", img: "/showcase/b2c-save-the-date.jpg", label: "Destination Save-the-Date" },
  { id: "b2c-vhs-date", img: "/showcase/b2c-vhs-date.jpg", label: "90s VHS Camcorder Date" },
  { id: "b2c-bedtime-toy", img: "/showcase/b2c-bedtime-toy.jpg", label: "3D Bedtime Toy Adventure" },
  { id: "b2c-rpg-tavern", img: "/showcase/b2c-rpg-tavern.jpg", label: "Tavern Party Lore Intro" }
];

const WITTY_STATUS = [
  "Popping fresh theater butter and adjusting the spotlight...",
  "Directing smooth cinema camera motion across every approved shot...",
  "Cueing the orchestral soundtrack and natural scene audio...",
  "Rolling the final print for your big-screen premiere..."
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export default function PopcornSnapProdPage() {
  const [state, setState] = useState<PublicState | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [heroMuted, setHeroMuted] = useState(true);
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);

  const [selectedTemplateId, setSelectedTemplateId] = useState("b2c-pet-detective");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9">("9:16");
  const [selectedPlanId, setSelectedPlanId] = useState("b2c-free-preview");
  const [selectedAudioTrack, setSelectedAudioTrack] = useState("cinematic_bed.mp3");

  const [paidOrderId, setPaidOrderId] = useState("");
  const [maxClipsAllowed, setMaxClipsAllowed] = useState(1);

  const [subjectName, setSubjectName] = useState("");
  const [subjectNotes, setSubjectNotes] = useState("");
  const [uploadedPhotos, setUploadedPhotos] = useState<UploadedPhoto[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeJobId, setActiveJobId] = useState("");
  const [selectedStills, setSelectedStills] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [wittyIndex, setWittyIndex] = useState(0);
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
              setNotice(`Ticket punched! ${verified.order.planName} is unlocked.`);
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
    const wittyTimer = window.setInterval(
      () => setWittyIndex((i) => (i + 1) % WITTY_STATUS.length),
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
      window.clearInterval(wittyTimer);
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
    setNotice(planId === "b2c-free-preview" ? "Unlocking your Free 5-Second Preview..." : "Opening secure checkout...");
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
        const maxC =
          planId === "b2c-free-preview"
            ? 1
            : planId === "b2c-mini-drop"
              ? 2
              : planId === "b2c-vip-annual"
                ? 6
                : 3;
        setMaxClipsAllowed(maxC);
        setNotice(`${data.checkout.planName} unlocked! Drop your photos below to roll camera.`);
        document.getElementById("step-upload")?.scrollIntoView({ behavior: "smooth" });
        await refresh();
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Checkout could not start.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateShoot(e: React.FormEvent) {
    e.preventDefault();
    if (!paidOrderId) {
      setNotice("Grab a Free 5-Sec Preview or Shoot Ticket in Step 3 before rolling camera.");
      document.getElementById("step-bundles")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (uploadedPhotos.length === 0) {
      setNotice("Please drop at least 1 photo first.");
      return;
    }
    setBusy(true);
    setNotice("Directing your personalized movie stills...");
    try {
      const tpl = state?.templates.find((t) => t.id === selectedTemplateId);
      const subRes = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          niche: tpl?.niche || "pet_cinema",
          name: subjectName.trim() || "My Star",
          identityLock: subjectNotes.trim() || "Preserve exact likeness, face, and markings from uploaded photos.",
          photos: uploadedPhotos.map((p) => ({ ...p, role: "primary_subject" }))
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
        shootData.shoot.candidateStills.slice(0, maxClipsAllowed).map((s: { id: string }) => s.id)
      );
      setNotice("Your movie stills are ready! Pick your favorite frames below to pop out your reel.");
      await refresh();
      document.getElementById("step-approve")?.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not create your shoot.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAnimate(jobId: string) {
    if (!paidOrderId) {
      setNotice("Please unlock a ticket first.");
      return;
    }
    if (selectedStills.length === 0) {
      setNotice("Select at least 1 favorite frame above.");
      return;
    }
    setBusy(true);
    setIsSubmitting(true);
    setNotice("Rolling camera on your approved frames...");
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

      setNotice("Your mini-movie is popping now — your premiere will appear right below automatically!");
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not animate your reel.");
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
      <div className="ps-sparkles" aria-hidden="true" />
      <main className="rc-shell">
        <header className="rc-topbar">
          <div className="rc-brand" style={{ display: "flex", alignItems: "center", gap: 11 }}>
            <img
              src="/brand/popcornsnap-emblem.png"
              alt="PopcornSnap emblem"
              width={38}
              height={38}
              style={{
                borderRadius: 10,
                border: "1.5px solid rgba(255, 207, 86, 0.55)",
                display: "block"
              }}
            />
            <span>PopcornSnap</span>
          </div>
          <nav className="rc-nav">
            <a href="#step-themes">Movie Genres</a>
            <a href="#step-bundles">Tickets</a>
            {paidOrderId ? (
              <span className="badge paid">Ticket Punched</span>
            ) : (
              <button
                type="button"
                className="butter-btn"
                style={{ padding: "8px 16px", fontSize: 13 }}
                onClick={() => handleCheckout("b2c-free-preview")}
              >
                Try Free 5s Preview
              </button>
            )}
          </nav>
        </header>

        {/* Playful Cinema Marquee Hero */}
        <section className="ps-hero">
          <div>
            <span className="badge warm">Now Showing · Instant Mini-Movies</span>
            <h1>
              Snap a casual photo. <span>Pop out a cinema movie.</span>
            </h1>
            <p>
              Star your dog in a Wes Anderson mystery, turn date-night selfies into a 90s theater
              rom-com, or launch a bedtime cloud adventure — approve every frame first, then grab the popcorn.
            </p>
            <div style={{ marginTop: 24, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button
                type="button"
                className="butter-btn"
                disabled={busy}
                onClick={() => handleCheckout("b2c-free-preview")}
              >
                Try Free 5-Sec Preview ($0)
              </button>
              <a href="#step-themes">
                <button type="button" className="secondary">
                  Browse 6 Movie Worlds
                </button>
              </a>
            </div>
            <div className="rc-pill-row">
              <span className="rc-pill">Free 5-sec preview clip</span>
              <span className="rc-pill">Approve every face first</span>
              <span className="rc-pill">9:16 Reels & 16:9 TV</span>
              <span className="rc-pill">Orchestral soundtracks</span>
            </div>
          </div>

          <div className="ps-marquee-frame">
            <div className="ps-stage">
              <span className="ps-now-showing">★ REAL SAMPLE REEL</span>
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
                  position: "absolute",
                  top: 14,
                  right: 14,
                  zIndex: 3,
                  padding: "6px 12px",
                  fontSize: 11.5,
                  background: "rgba(14, 16, 32, 0.88)",
                  color: "#ffcf56",
                  border: "1px solid rgba(255, 207, 86, 0.65)",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.4)"
                }}
              >
                {heroMuted ? "🔇 Tap for Sound" : "🔊 Sound On"}
              </button>
              <video
                ref={heroVideoRef}
                autoPlay
                muted={heroMuted}
                loop
                playsInline
                poster="/showcase/b2c-pet-detective.jpg"
                src="/media/hero-sizzle.mp4"
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            </div>
          </div>
        </section>

        {/* Animated 35mm Filmstrip Ticker */}
        <div className="ps-filmstrip" aria-hidden="true">
          <div className="ps-filmstrip-track">
            <span>🍿 GRAND BUDAPEST PET DETECTIVE</span>
            <span>★</span>
            <span>🎬 VOGUE RUNWAY PET</span>
            <span>★</span>
            <span>🌴 AMALFI SAVE-THE-DATE</span>
            <span>★</span>
            <span>📼 90S VHS MOVIE NIGHT</span>
            <span>★</span>
            <span>🌙 3D BEDTIME CLOUD BOAT</span>
            <span>★</span>
            <span>⚔️ TAVERN LORE INTRO</span>
            <span>★</span>
            <span>🍿 GRAND BUDAPEST PET DETECTIVE</span>
            <span>★</span>
            <span>🎬 VOGUE RUNWAY PET</span>
            <span>★</span>
            <span>🌴 AMALFI SAVE-THE-DATE</span>
          </div>
        </div>

        {notice && <div className="rc-status">{notice}</div>}

        {/* STEP 1 */}
        <section id="step-themes" className="rc-card">
          <span className="rc-eyebrow">Step 1 · Pick Your Feature Film</span>
          <h2>Choose Your Movie World</h2>
          <p className="rc-sub">Every theme comes with bespoke cinema lighting, framing, and movie-grade color.</p>
          <div className="rc-grid-3">
            {state?.templates.map((tpl) => (
              <button
                type="button"
                key={tpl.id}
                className={`rc-theme-card ${selectedTemplateId === tpl.id ? "active" : ""}`}
                onClick={() => setSelectedTemplateId(tpl.id)}
              >
                <div className="rc-poster-img">
                  <img src={`/showcase/${tpl.id}.jpg`} alt={tpl.title} />
                </div>
                <div className="rc-theme-body">
                  <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 18, marginBottom: 4 }}>
                    {tpl.title}
                  </div>
                  <div style={{ fontSize: 13, color: "var(--muted)" }}>{tpl.tagline}</div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* STEP 2 */}
        <section className="rc-card">
          <span className="rc-eyebrow">Step 2 · Screen Size</span>
          <h2>Choose Vertical Reels or Big-Screen Cinema</h2>
          <div className="rc-grid-2">
            <button
              type="button"
              className={`rc-theme-card ${aspectRatio === "9:16" ? "active" : ""}`}
              style={{ padding: 18 }}
              onClick={() => setAspectRatio("9:16")}
            >
              <div className="rc-format-box">
                <div className="rc-frame-tall">9:16</div>
              </div>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 18 }}>
                9:16 Vertical Reels & TikTok
              </div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 3 }}>
                Full-screen phone framing built for viral posts and texting the group chat.
              </div>
            </button>

            <button
              type="button"
              className={`rc-theme-card ${aspectRatio === "16:9" ? "active" : ""}`}
              style={{ padding: 18 }}
              onClick={() => setAspectRatio("16:9")}
            >
              <div className="rc-format-box">
                <div className="rc-frame-wide">16:9 Cinema</div>
              </div>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 18 }}>
                16:9 Widescreen TV & YouTube
              </div>
              <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 3 }}>
                Classic theatrical framing built for living-room movie nights and big screens.
              </div>
            </button>
          </div>
        </section>

        {/* STEP 3 */}
        <section id="step-bundles" className="rc-card">
          <span className="rc-eyebrow">Step 3 · Soundtrack & Box Office Tickets</span>
          <h2>Preview Your Movie Score & Grab a Ticket</h2>
          <div
            style={{
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
              alignItems: "center",
              marginBottom: 22,
              padding: "14px 16px",
              borderRadius: 16,
              background: "var(--panel-soft)",
              border: "1px solid var(--line)"
            }}
          >
            <strong style={{ fontSize: 14 }}>Movie Soundtrack:</strong>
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

          <div className="rc-grid-3">
            {state?.pricing.map((tier) => (
              <div
                key={tier.id}
                className={`rc-bundle-card ${selectedPlanId === tier.id ? "selected" : ""}`}
              >
                <div>
                  <div className="rc-bundle-header">
                    <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 20 }}>
                      {tier.name}
                    </h3>
                    {tier.badge && <span className="badge warm">{tier.badge}</span>}
                  </div>
                  <div className="rc-bundle-price">{tier.priceLabel}</div>
                  <ul style={{ paddingLeft: 18, margin: "0 0 18px", fontSize: 13.5, color: "var(--muted)" }}>
                    {tier.features.map((f) => (
                      <li key={f} style={{ marginBottom: 5 }}>
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  className={tier.priceCents === 0 ? "butter-btn" : ""}
                  disabled={busy}
                  onClick={() => handleCheckout(tier.id)}
                >
                  {paidOrderId && selectedPlanId === tier.id
                    ? tier.priceCents === 0
                      ? "Free Preview Active ✓"
                      : "Ticket Punched ✓"
                    : tier.priceCents === 0
                      ? "Try Free 5-Sec Preview"
                      : `Unlock ${tier.priceLabel}`}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* STEP 4 */}
        <section id="step-upload" className="rc-card">
          <span className="rc-eyebrow">Step 4 · Casting Call</span>
          <h2>Drop 1–6 Casual Phone Photos</h2>
          <p className="rc-sub">
            {paidOrderId
              ? "Your ticket is punched — drop your photos below to shoot your personalized movie stills!"
              : "Grab a Free 5-Sec Preview or Movie Ticket above first to start."}
          </p>

          <form onSubmit={handleCreateShoot}>
            <div className="rc-grid-2">
              <div>
                <label>Star Name</label>
                <input
                  placeholder="e.g., Mochi the Corgi, Maya & Jordan"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                />
              </div>
              <div>
                <label>Optional Details to Preserve</label>
                <input
                  placeholder="e.g., white forehead blaze, red scarf, big grin"
                  value={subjectNotes}
                  onChange={(e) => setSubjectNotes(e.target.value)}
                />
              </div>
            </div>

            <label>Photos (Drag & Drop or Click)</label>
            <div
              className={`rc-dropzone ${isDragging ? "dragging" : ""}`}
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
              <strong>🍿 Drop photos here or click to browse</strong>
              <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 4 }}>
                Clear faces or pet markings in good light give the sharpest movie-star results.
              </div>
            </div>

            {uploadedPhotos.length > 0 && (
              <div className="rc-thumbs">
                {uploadedPhotos.map((p, idx) => (
                  <div key={`${p.filename}-${idx}`} className="rc-thumb">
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

            <div style={{ marginTop: 18 }}>
              <button type="submit" disabled={busy || !paidOrderId || uploadedPhotos.length === 0}>
                {busy ? "Rolling Still Camera..." : "Generate My Movie Stills"}
              </button>
            </div>
          </form>
        </section>

        {/* STEP 5 */}
        {activeJob && (
          <section id="step-approve" className="rc-card">
            <span className="rc-eyebrow">Step 5 · Director&apos;s Cut & Premiere</span>
            <h2>Pick Your Favorite Frames & Roll Camera</h2>
            <p className="rc-sub">
              Tap up to {maxClipsAllowed} favorite still(s) below, then hit Animate!
            </p>

            <div className="rc-still-grid">
              {activeJob.candidateStills.map((st) => {
                const isSelected = selectedStills.includes(st.id);
                return (
                  <button
                    type="button"
                    key={st.id}
                    className={`rc-still-tile ${activeIsWide ? "wide" : ""} ${isSelected ? "selected" : ""}`}
                    onClick={() => toggleStill(st.id)}
                  >
                    <img src={st.publicUrl} alt={st.angleLabel} />
                    <div className="rc-still-meta">
                      <strong>{isSelected ? "STARRING · " : ""}</strong>
                      {st.angleLabel}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="butter-btn"
              disabled={busy || !paidOrderId || selectedStills.length === 0}
              onClick={() => handleAnimate(activeJob.id)}
            >
              {busy ? "Rolling Camera..." : `🎬 Animate ${selectedStills.length} Selected Frame(s)`}
            </button>

            {isAnimating ? (
              <div style={{ marginTop: 20 }}>
                <div className="rc-placeholder">
                  <div className="rc-spinner" />
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{WITTY_STATUS[wittyIndex]}</div>
                  <div className="rc-progress">
                    <div style={{ width: `${progressPct}%` }} />
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
                    {pendingDone}/{pendingTotal} scene(s) ready · Elapsed {elapsedSec}s
                  </div>
                </div>
              </div>
            ) : (
              activeJob.assembly && (
                <div style={{ marginTop: 22, display: "flex", gap: 22, flexWrap: "wrap", alignItems: "flex-start" }}>
                  <video
                    controls
                    playsInline
                    style={{
                      width: activeIsWide ? "min(100%, 560px)" : "min(100%, 300px)",
                      borderRadius: 16,
                      border: "2px solid rgba(255, 207, 86, 0.5)"
                    }}
                    src={activeJob.assembly.publicUrl}
                  />
                  <div>
                    <h3 style={{ marginTop: 0, fontFamily: "var(--font-display)", fontSize: 26 }}>
                      🍿 Your Premiere Is Ready!
                    </h3>
                    <p style={{ color: "var(--muted)", fontSize: 14 }}>
                      HD ({activeJob.assembly.resolution}) · {activeJob.assembly.durationSec}s with mixed movie score.
                    </p>
                    <a href={activeJob.assembly.publicUrl} download>
                      <button type="button" className="butter-btn">Download Movie MP4</button>
                    </a>
                  </div>
                </div>
              )
            )}
          </section>
        )}

        <footer className="rc-footer">
          An <strong>NVESTED REALITY LLC</strong> product · © 2026 NVESTED REALITY LLC. All rights reserved. ·
          Support: <a href="mailto:admin@Nvestedreality.com">admin@Nvestedreality.com</a>
        </footer>
      </main>
    </>
  );
}
