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

const MOVIE_POSTERS = [
  { id: "b2c-pet-detective", title: "Grand Budapest Pet Detective", tag: "PETS", img: "/showcase/b2c-pet-detective.jpg" },
  { id: "b2c-vogue-pet", title: "Vogue Runway Pet", tag: "COUTURE PET", img: "/showcase/b2c-vogue-pet.jpg" },
  { id: "b2c-save-the-date", title: "Amalfi Save-the-Date", tag: "ROMANCE", img: "/showcase/b2c-save-the-date.jpg" },
  { id: "b2c-vhs-date", title: "90s VHS Camcorder Date", tag: "NOSTALGIA", img: "/showcase/b2c-vhs-date.jpg" },
  { id: "b2c-bedtime-toy", title: "3D Bedtime Toy Adventure", tag: "FAMILY", img: "/showcase/b2c-bedtime-toy.jpg" },
  { id: "b2c-rpg-tavern", title: "Tavern Party Lore Intro", tag: "FANTASY", img: "/showcase/b2c-rpg-tavern.jpg" }
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export default function PopcornSnapCinemaPage() {
  const [state, setState] = useState<PublicState | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [heroMuted, setHeroMuted] = useState(true);
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);

  const [selectedTemplateId, setSelectedTemplateId] = useState("b2c-pet-detective");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9">("9:16");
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
              setNotice(`Ticket punched (${verified.order.planName})! Drop your photos in the Director's Booth below.`);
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
          setNotice("Lights up! Your PopcornSnap mini-movie premiere is ready to watch and download.");
        }
        await refresh();
      } catch {
        // Keep checking
      }
    }, 8000);
    return () => clearInterval(poller);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeJob?.id, activeJob?.status]);

  async function ingestFiles(fileList: FileList | File[]) {
    const images = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) {
      setNotice("Drop PNG, JPG, or WEBP photos of your pet, partner, or crew.");
      return;
    }
    const decoded = await Promise.all(
      images.slice(0, 5).map(async (file) => ({
        filename: file.name,
        mimeType: file.type || "image/png",
        dataUrl: await readFileAsDataUrl(file)
      }))
    );
    setUploadedPhotos((prev) => [...prev, ...decoded].slice(0, 5));
    setNotice(`Cast ${decoded.length} photo(s) in the Director's Booth!`);
  }

  async function handleCheckout(planId: string) {
    setBusy(true);
    setNotice("Punching your theater ticket...");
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
        setMaxClipsAllowed(planId === "b2c-free-preview" ? 1 : planId === "b2c-mini-drop" ? 2 : 6);
        setNotice(`Ticket punched (${data.checkout.planName})! Drop your photos below to roll camera.`);
        await refresh();
        document.getElementById("directors-booth")?.scrollIntoView({ behavior: "smooth" });
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not open ticket checkout.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateStoryboard(e: React.FormEvent) {
    e.preventDefault();
    if (!paidOrderId) {
      setNotice("Punch a Free 5-Sec Preview ticket or movie pass in the Box Office first!");
      document.getElementById("box-office")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (uploadedPhotos.length === 0) {
      setNotice("Drop at least one casual photo first.");
      return;
    }
    setBusy(true);
    setNotice("Developing your storyboard frames — pick your favorites before motion rolls...");
    try {
      const subjRes = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: subjectName.trim() || "Our Star",
          niche: "pets",
          identityLock: subjectNotes.trim() || "Exact likeness and personality from the uploaded photo",
          photos: uploadedPhotos.map((p, idx) => ({
            filename: p.filename,
            mimeType: p.mimeType,
            dataUrl: p.dataUrl,
            role: idx === 0 ? "primary_subject" : "secondary_subject"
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
      setNotice("Storyboard frames ready! Click to approve your favorite shots and pop out your movie.");
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not create storyboard.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRenderMovie() {
    if (!activeJob || selectedStills.length === 0) return;
    setBusy(true);
    setIsSubmitting(true);
    setNotice("Rolling camera and mixing your movie score...");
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

      setNotice("Your mini-movie is popping now — your premiere will play right here automatically!");
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not animate movie.");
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

  const activePoster = MOVIE_POSTERS.find((p) => p.id === selectedTemplateId) || MOVIE_POSTERS[0];

  return (
    <div className="ps-shell">
      <header className="ps-topbar">
        <a href="#" aria-label="PopcornSnap Home" style={{ display: "inline-flex", alignItems: "center" }}>
          <img
            src="/brand/popcornsnap-logo.svg"
            alt="PopcornSnap"
            height={42}
            style={{ display: "block", width: "auto" }}
          />
        </a>
        <nav className="ps-nav">
          <a href="#poster-lobby">Now Showing</a>
          <a href="#box-office">Box Office</a>
          <a href="#directors-booth">Director&apos;s Booth</a>
          <button
            type="button"
            className="ps-btn-butter"
            style={{ padding: "10px 18px", fontSize: 13 }}
            onClick={() => handleCheckout("b2c-free-preview")}
          >
            {paidOrderId ? "Ticket Punched" : "Try Free 5s Preview"}
          </button>
        </nav>
      </header>

      {/* 1. ILLUMINATED RETRO CINEMA MARQUEE HERO */}
      <section className="ps-marquee-board">
        <div className="ps-hero-grid">
          <div>
            <span className="ps-sticker">Now Showing · Instant Mini-Movies</span>
            <h1>
              Snap a photo.
              <br />
              <span>Pop out a movie.</span>
            </h1>
            <p>
              Turn one casual camera-roll shot of your dog, partner, or weekend crew into a
              charming cinema short. Pick your movie poster, approve every face before animation
              begins, and grab the popcorn.
            </p>
            <div style={{ marginTop: 24, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button
                type="button"
                className="ps-btn-butter"
                disabled={busy}
                onClick={() => handleCheckout("b2c-free-preview")}
              >
                Punch Free 5-Sec Preview ($0)
              </button>
              <a href="#poster-lobby">
                <button type="button" className="ps-btn-ghost">
                  Pick a Movie Poster
                </button>
              </a>
            </div>
          </div>

          <div className="ps-screen-cabinet">
            <video
              ref={heroVideoRef}
              src="/media/hero-sizzle.mp4"
              autoPlay
              loop
              muted={heroMuted}
              playsInline
            />
            <div className="ps-screen-bar">
              <span>Feature: {activePoster.title}</span>
              <button
                type="button"
                className="ps-btn-ghost"
                style={{ padding: "5px 12px", fontSize: 11 }}
                onClick={() => {
                  const next = !heroMuted;
                  setHeroMuted(next);
                  if (heroVideoRef.current) heroVideoRef.current.muted = next;
                }}
              >
                {heroMuted ? "Unmute Theater" : "Mute"}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 35MM SPROCKET-HOLE FILMSTRIP */}
      <div className="ps-filmstrip" aria-hidden="true">
        <div className="ps-filmstrip-track">
          <span>★ FREE 5-SEC PREVIEW CLIP</span>
          <span>★ APPROVE EVERY FACE FIRST</span>
          <span>★ 9:16 REELS &amp; 16:9 TV</span>
          <span>★ ORCHESTRAL MOVIE SCORES</span>
          <span>★ ZERO SUBSCRIPTION REQUIRED</span>
          <span>★ FREE 5-SEC PREVIEW CLIP</span>
          <span>★ APPROVE EVERY FACE FIRST</span>
          <span>★ 9:16 REELS &amp; 16:9 TV</span>
          <span>★ ORCHESTRAL MOVIE SCORES</span>
        </div>
      </div>

      {/* 3. INTERACTIVE MOVIE POSTER LOBBY */}
      <section id="poster-lobby" style={{ marginBottom: 60 }}>
        <div className="ps-section-head">
          <div>
            <span className="ps-sticker" style={{ transform: "rotate(1deg)" }}>
              Lobby Display · 6 Genres
            </span>
            <h2>Pick Tonight&apos;s Feature Film</h2>
          </div>
          <p style={{ margin: 0, color: "var(--muted)", maxWidth: 420, fontSize: 14 }}>
            Click any poster to lock its art direction, camera grammar, and soundtrack into your Director&apos;s Booth.
          </p>
        </div>

        <div className="ps-poster-rail">
          {MOVIE_POSTERS.map((poster) => {
            const active = selectedTemplateId === poster.id;
            return (
              <button
                key={poster.id}
                type="button"
                className={`ps-poster-card ${active ? "active" : ""}`}
                onClick={() => {
                  setSelectedTemplateId(poster.id);
                  setNotice(`Selected "${poster.title}" — punch a ticket or drop your photo below!`);
                }}
              >
                <span className="ps-poster-badge">{active ? "SELECTED" : poster.tag}</span>
                <img src={poster.img} alt={poster.title} />
                <div className="ps-poster-caption">{poster.title}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. PHYSICAL PERFORATED MOVIE TICKET BOOTH */}
      <section id="box-office">
        <div className="ps-section-head">
          <div>
            <span className="ps-sticker">Box Office · Admit One</span>
            <h2>Grab Your Theater Ticket</h2>
          </div>
          <p style={{ margin: 0, color: "var(--muted)", maxWidth: 420, fontSize: 14 }}>
            Start with a free 5-second preview clip, or unlock a full HD multi-scene mini-movie with zero watermark.
          </p>
        </div>

        <div className="ps-ticket-grid">
          {(state?.pricing || []).map((tier, idx) => (
            <div key={tier.id} className={`ps-ticket ${idx === 2 ? "featured" : ""}`}>
              <div>
                <div className="ps-ticket-admit">
                  ADMIT ONE · {tier.priceCents === 0 ? "COMPLIMENTARY" : "FEATURE PASS"}
                </div>
                <div className="ps-ticket-price">{tier.priceLabel}</div>
                <div style={{ fontWeight: 800, fontSize: 16 }}>{tier.name}</div>
              </div>
              <div className="ps-ticket-perf" />
              <div>
                <ul style={{ margin: "0 0 16px", paddingLeft: 18, fontSize: 13, lineHeight: 1.6 }}>
                  {tier.features.slice(0, 3).map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="ps-btn-butter"
                  style={{ width: "100%" }}
                  disabled={busy}
                  onClick={() => handleCheckout(tier.id)}
                >
                  {tier.priceCents === 0 ? "Unlock Free Preview" : "Punch Ticket"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {notice && <div className="ps-notice">{notice}</div>}

      {/* 5. THE DIRECTOR'S BOOTH (FUNCTIONAL UPLOAD + STORYBOARD + PREMIERE) */}
      <section id="directors-booth" className="ps-booth">
        <div className="ps-booth-grid">
          <form onSubmit={handleCreateStoryboard}>
            <span className="ps-sticker" style={{ transform: "none" }}>
              Director&apos;s Booth · {activePoster.title}
            </span>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: 32, margin: "12px 0 6px" }}>
              Cast Your Star &amp; Roll Camera
            </h2>
            <p style={{ color: "var(--muted)", fontSize: 14, marginTop: 0 }}>
              Drop 1–5 phone photos of your pet, partner, or crew. You approve every still frame before motion begins.
            </p>

            <label className="ps-label">Star&apos;s Name</label>
            <input
              className="ps-input"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="e.g. Barnaby the Frenchie (or Mia & Jordan)"
              required
            />

            <label className="ps-label">Fun Detail or Costume Note (Optional)</label>
            <input
              className="ps-input"
              value={subjectNotes}
              onChange={(e) => setSubjectNotes(e.target.value)}
              placeholder="e.g. tiny detective trench coat and red collar"
            />

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label className="ps-label">Screen Format</label>
                <select
                  className="ps-select"
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as "9:16" | "16:9")}
                >
                  <option value="9:16">9:16 Vertical Reels / TikTok</option>
                  <option value="16:9">16:9 Widescreen Cinema TV</option>
                </select>
              </div>
              <div>
                <label className="ps-label">Movie Score</label>
                <select
                  className="ps-select"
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

            <label className="ps-label">Upload Photos (Drag &amp; Drop)</label>
            <div
              className={`ps-dropzone ${isDragging ? "dragging" : ""}`}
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
              <div style={{ fontWeight: 700, fontSize: 14 }}>
                {uploadedPhotos.length > 0
                  ? `${uploadedPhotos.length} photo(s) ready — drop more or click to change`
                  : "Drop your photos right here, or click to browse"}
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

            <div style={{ marginTop: 18 }}>
              <button type="submit" className="ps-btn-butter" disabled={busy}>
                {busy ? "Developing Storyboard..." : "Develop Storyboard Frames"}
              </button>
            </div>
          </form>

          <div>
            <h3 style={{ fontFamily: "var(--font-display)", fontSize: 24, marginTop: 0 }}>
              Screening Room &amp; Frame Approval
            </h3>
            {!activeJob ? (
              <div
                style={{
                  borderRadius: 18,
                  padding: 28,
                  border: "1px dashed rgba(255, 247, 232, 0.2)",
                  color: "var(--muted)",
                  fontSize: 14,
                  lineHeight: 1.65
                }}
              >
                Your storyboard contact frames and final animated movie premiere will appear right
                here. Punch the complimentary <strong>$0 Free 5-Sec Preview</strong> ticket above to
                test it immediately!
              </div>
            ) : (
              <div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 10 }}>
                  {activeJob.candidateStills.map((st) => {
                    const sel = selectedStills.includes(st.id);
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => toggleStill(st.id)}
                        style={{
                          padding: 0,
                          borderRadius: 12,
                          overflow: "hidden",
                          border: sel ? "3px solid var(--gold)" : "1px solid rgba(255,255,255,0.2)",
                          background: "#090b16",
                          color: "var(--cream)",
                          cursor: "pointer"
                        }}
                      >
                        <img src={st.publicUrl} alt={st.angleLabel} style={{ width: "100%", display: "block" }} />
                        <div style={{ padding: "6px 8px", fontSize: 11 }}>
                          {sel ? "★ " : ""}
                          {st.angleLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div style={{ marginTop: 16 }}>
                  <button
                    type="button"
                    className="ps-btn-butter"
                    disabled={busy || isAnimating || selectedStills.length === 0}
                    onClick={handleRenderMovie}
                  >
                    {isAnimating
                      ? "Popping Your Mini-Movie..."
                      : `Approve ${selectedStills.length} Frame(s) & Roll Premiere`}
                  </button>
                </div>

                {activeJob.assembly && (
                  <div style={{ marginTop: 20 }}>
                    <video
                      controls
                      playsInline
                      src={activeJob.assembly.publicUrl}
                      style={{
                        width: "100%",
                        maxWidth: 420,
                        borderRadius: 16,
                        border: "2px solid var(--gold)"
                      }}
                    />
                    <div style={{ marginTop: 10 }}>
                      <a href={activeJob.assembly.publicUrl} download>
                        <button type="button" className="ps-btn-butter">
                          Download Movie MP4
                        </button>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <footer className="ps-footer">
        <img
          src="/brand/popcornsnap-logo.svg"
          alt="PopcornSnap"
          height={30}
          style={{ display: "block", width: "auto" }}
        />
        <div>
          An <strong>NVESTED REALITY LLC</strong> product · © 2026 NVESTED REALITY LLC. All rights reserved. ·
          Support: <a href="mailto:admin@Nvestedreality.com">admin@Nvestedreality.com</a>
        </div>
      </footer>
    </div>
  );
}
