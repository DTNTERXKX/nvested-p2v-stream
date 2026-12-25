"use client";

import { useEffect, useRef, useState } from "react";
import type { AnalyticsEventType, AudioTrackOption, PricingTier } from "@p2v/core";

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

interface MoviePosterSpec {
  id: string;
  reel: string;
  title: string;
  shortTitle: string;
  tag: string;
  img: string;
  shots: string;
  photoTip: string;
  defaultTrack: string;
}

const MOVIE_POSTERS: MoviePosterSpec[] = [
  {
    id: "b2c-pet-detective",
    reel: "REEL 01",
    title: "Grand Budapest Pet Detective",
    shortTitle: "Pet Detective",
    tag: "PETS",
    img: "/showcase/b2c-pet-detective.jpg",
    shots: "Pastel hotel lobby dolly, trench-coat close-up, mystery clue reveal.",
    photoTip: "Front-facing pet photo in bright window light with ears and collar clear.",
    defaultTrack: "cinematic_bed.mp3"
  },
  {
    id: "b2c-vogue-pet",
    reel: "REEL 02",
    title: "Vogue Runway Pet",
    shortTitle: "Runway Pet",
    tag: "COUTURE PET",
    img: "/showcase/b2c-vogue-pet.jpg",
    shots: "Low-angle catwalk stride, flashbulb hero turn, magazine cover hold.",
    photoTip: "Full-body or chest-up shot where fur color and markings read cleanly.",
    defaultTrack: "cinematic_bed.mp3"
  },
  {
    id: "b2c-save-the-date",
    reel: "REEL 03",
    title: "Amalfi Save-the-Date",
    shortTitle: "Amalfi Coast",
    tag: "ROMANCE",
    img: "/showcase/b2c-save-the-date.jpg",
    shots: "Golden-hour cliffside terrace, candid laugh close-up, sunset toast.",
    photoTip: "One clear photo of both faces together, no sunglasses covering eyes.",
    defaultTrack: "cinematic_bed.mp3"
  },
  {
    id: "b2c-vhs-date",
    reel: "REEL 04",
    title: "90s VHS Camcorder Date",
    shortTitle: "90s VHS Date",
    tag: "NOSTALGIA",
    img: "/showcase/b2c-vhs-date.jpg",
    shots: "Handheld camcorder pan, diner neon laugh, timestamped freeze frame.",
    photoTip: "Casual phone candid works great here. Warm indoor or evening light.",
    defaultTrack: "cinematic_bed.mp3"
  },
  {
    id: "b2c-bedtime-toy",
    reel: "REEL 05",
    title: "3D Bedtime Toy Adventure",
    shortTitle: "Toy Adventure",
    tag: "FAMILY",
    img: "/showcase/b2c-bedtime-toy.jpg",
    shots: "Bedroom moonbeam crane shot, stuffed animal wake-up, starry finale.",
    photoTip: "Snap the plush toy or bedroom favorite sitting upright on a bed or desk.",
    defaultTrack: "cinematic_bed.mp3"
  },
  {
    id: "b2c-rpg-tavern",
    reel: "REEL 06",
    title: "Tavern Party Lore Intro",
    shortTitle: "Tavern Lore",
    tag: "FANTASY",
    img: "/showcase/b2c-rpg-tavern.jpg",
    shots: "Candlelit tavern orbit, tankard raise, dramatic campaign title beat.",
    photoTip: "Drop a selfie or group shot; mention armor, cloak, or class in the note.",
    defaultTrack: "cinematic_bed.mp3"
  }
];

const TIER_BADGES: Record<string, string> = {
  "b2c-free-preview": "TEST DRIVE",
  "b2c-mini-drop": "QUICK GIFT",
  "b2c-pack-standard": "MOST POPULAR",
  "b2c-vip-pass": "YEAR-ROUND CREW"
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function getOrCreateVisitorId(): string {
  if (typeof window === "undefined") return "anon";
  try {
    const key = "ps_visitor_id";
    let id = window.localStorage.getItem(key);
    if (!id) {
      id = `v_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
      window.localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return "anon";
  }
}

export default function PopcornSnapCinemaPage() {
  const [state, setState] = useState<PublicState | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [heroMuted, setHeroMuted] = useState(true);
  const [timecode, setTimecode] = useState("00:00:00:00");
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [playingTrack, setPlayingTrack] = useState<string | null>(null);
  const pageViewSentRef = useRef(false);

  const [selectedTemplateId, setSelectedTemplateId] = useState("b2c-pet-detective");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9">("9:16");
  const [selectedAudioTrack, setSelectedAudioTrack] = useState("cinematic_bed.mp3");

  const [paidOrderId, setPaidOrderId] = useState("");
  const [paidPlanName, setPaidPlanName] = useState("");
  const [maxClipsAllowed, setMaxClipsAllowed] = useState(1);

  const [subjectName, setSubjectName] = useState("");
  const [subjectNotes, setSubjectNotes] = useState("");
  const [uploadedPhotos, setUploadedPhotos] = useState<UploadedPhoto[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeJobId, setActiveJobId] = useState("");
  const [selectedStills, setSelectedStills] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function track(event: AnalyticsEventType, meta?: Record<string, string | number>) {
    if (typeof window === "undefined") return;
    const visitorId = getOrCreateVisitorId();
    const params = new URLSearchParams(window.location.search);
    void fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        event,
        visitorId,
        path: window.location.pathname,
        referrer: document.referrer || undefined,
        utmSource: params.get("utm_source") || undefined,
        utmMedium: params.get("utm_medium") || undefined,
        utmCampaign: params.get("utm_campaign") || undefined,
        meta
      })
    }).catch(() => {});

    const w = window as unknown as {
      gtag?: (...args: unknown[]) => void;
      fbq?: (...args: unknown[]) => void;
    };
    if (typeof w.gtag === "function") {
      w.gtag("event", event, meta || {});
    }
    if (typeof w.fbq === "function") {
      if (event === "checkout_start") w.fbq("track", "InitiateCheckout", meta || {});
      else if (event === "checkout_complete") w.fbq("track", "Purchase", meta || {});
    }
  }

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
          setPaidPlanName(matched.planName);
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
              setPaidPlanName(verified.order.planName);
              setMaxClipsAllowed(verified.order.maxClips);
              track("checkout_complete", { planId: verified.order.planId });
              setNotice(`Ticket punched (${verified.order.planName}). Drop your photos in the Director's Booth below.`);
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
    if (!pageViewSentRef.current) {
      pageViewSentRef.current = true;
      track("page_view");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live 24fps timecode tied to the projection screen video
  useEffect(() => {
    const timer = setInterval(() => {
      const t = heroVideoRef.current?.currentTime ?? 0;
      const mins = Math.floor(t / 60);
      const secs = Math.floor(t % 60);
      const frames = Math.floor((t % 1) * 24);
      const pad = (n: number) => String(n).padStart(2, "0");
      setTimecode(`00:${pad(mins)}:${pad(secs)}:${pad(frames)}`);
    }, 125);
    return () => clearInterval(timer);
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
          setNotice("Lights up. Your PopcornSnap mini-movie is ready to watch and download.");
        }
        await refresh();
      } catch {
        // Keep checking
      }
    }, 8000);
    return () => clearInterval(poller);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeJob?.id, activeJob?.status]);

  function toggleAudioPreview(filename: string) {
    if (!previewAudioRef.current) return;
    if (playingTrack === filename) {
      previewAudioRef.current.pause();
      setPlayingTrack(null);
      track("audio_toggle", { source: "jukebox", action: "pause", track: filename });
      return;
    }
    previewAudioRef.current.src = `/api/audio/${encodeURIComponent(filename)}`;
    previewAudioRef.current.currentTime = 0;
    void previewAudioRef.current.play().catch(() => {});
    setPlayingTrack(filename);
    setSelectedAudioTrack(filename);
    track("audio_toggle", { source: "jukebox", action: "play", track: filename });
  }

  function selectPoster(poster: MoviePosterSpec, scrollToBooth = false) {
    setSelectedTemplateId(poster.id);
    track("look_select", { templateId: poster.id });
    setNotice(`Feature locked: "${poster.title}". Punch a ticket or drop your photo below.`);
    if (scrollToBooth) {
      document.getElementById("directors-booth")?.scrollIntoView({ behavior: "smooth" });
    }
  }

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
    setNotice(`Cast ${decoded.length} photo(s) into the Director's Booth.`);
  }

  async function handleCheckout(planId: string) {
    setBusy(true);
    setNotice("Punching your theater ticket...");
    const visitorId = getOrCreateVisitorId();
    track("checkout_start", { planId });
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, visitorId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.checkout.mode === "stripe_live" && data.checkout.checkoutUrl) {
        window.location.href = data.checkout.checkoutUrl;
        return;
      }
      if (data.checkout.orderId) {
        setPaidOrderId(data.checkout.orderId);
        setPaidPlanName(data.checkout.planName || "Free 5-Sec Preview");
        setMaxClipsAllowed(planId === "b2c-free-preview" ? 1 : planId === "b2c-mini-drop" ? 2 : 6);
        setNotice(`Ticket punched (${data.checkout.planName}). Drop your photos below to roll camera.`);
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
      setNotice("Punch a Free 5-Sec Preview ticket or movie pass in the Box Office first.");
      document.getElementById("box-office")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (uploadedPhotos.length === 0) {
      setNotice("Drop at least one casual photo first.");
      return;
    }
    setBusy(true);
    setNotice("Developing your storyboard frames so you can approve every face first...");
    const visitorId = getOrCreateVisitorId();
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
          aspectRatio,
          visitorId
        })
      });
      const shootData = await shootRes.json();
      if (!shootRes.ok) throw new Error(shootData.error);

      setActiveJobId(shootData.shoot.id);
      setSelectedStills(
        shootData.shoot.candidateStills.slice(0, maxClipsAllowed).map((s: { id: string }) => s.id)
      );
      setNotice("Storyboard frames are ready. Click your favorite shots, then roll your premiere.");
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
    const visitorId = getOrCreateVisitorId();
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
          audioTrack: selectedAudioTrack || undefined,
          visitorId
        })
      });
      if (!renRes.ok) throw new Error((await renRes.json()).error);

      setNotice("Your mini-movie is popping now. The premiere player will update right here automatically.");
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
  const activeTrackLabel =
    state?.audioTracks.find((t) => t.filename === selectedAudioTrack)?.label || "Cinematic Bed";

  return (
    <div className="ps-shell">
      <audio
        ref={previewAudioRef}
        onEnded={() => setPlayingTrack(null)}
        style={{ display: "none" }}
      />

      {/* TOP MARQUEE HEADER */}
      <header className="ps-topbar">
        <a href="#" aria-label="PopcornSnap Home" style={{ display: "inline-flex", alignItems: "center" }}>
          <img
            src="/brand/popcornsnap-logo.svg"
            alt="PopcornSnap"
            height={40}
            style={{ display: "block", width: "auto" }}
          />
        </a>
        <nav className="ps-nav">
          <a href="#poster-lobby">Now Showing</a>
          <a href="#box-office">Box Office</a>
          <a href="#directors-booth">Director&apos;s Booth</a>
          <button
            type="button"
            className={`ps-status-pill ${paidOrderId ? "punched" : ""}`}
            disabled={busy}
            onClick={() =>
              paidOrderId
                ? document.getElementById("directors-booth")?.scrollIntoView({ behavior: "smooth" })
                : handleCheckout("b2c-free-preview")
            }
          >
            {paidOrderId ? `Ticket Punched · ${paidPlanName || "Ready"}` : "Free 5s Preview ($0)"}
          </button>
        </nav>
      </header>

      {/* STAGE 1: ASYMMETRIC REVIVAL-HOUSE HERO */}
      <section className="ps-hero-stage">
        <div className="ps-hero-copy">
          <span className="ps-kicker">
            <span className="ps-tally-dot" />
            Screening Room Open · Instant Mini-Movies
          </span>

          <h1>
            Snap a photo.
            <br />
            <em>Pop out a movie.</em>
          </h1>

          <p className="ps-hero-lead">
            Drop one casual camera-roll shot of your dog, partner, or weekend crew. You approve
            every single frame before motion rolls, pick a real movie score, and walk away with a
            short film ready for Reels or the living-room TV.
          </p>

          <div className="ps-hero-actions">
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
                Browse 6 Features
              </button>
            </a>
          </div>

          <div className="ps-clock-strip">
            <div className="ps-clock-beat">
              <div className="ps-clock-time">00:00 · CAST</div>
              <div className="ps-clock-label">Pick a feature &amp; drop 1 to 5 photos</div>
            </div>
            <div className="ps-clock-beat">
              <div className="ps-clock-time">00:15 · APPROVE</div>
              <div className="ps-clock-label">Check every face before animation runs</div>
            </div>
            <div className="ps-clock-beat">
              <div className="ps-clock-time">00:45 · PREMIERE</div>
              <div className="ps-clock-label">Download HD MP4 with mixed score</div>
            </div>
          </div>
        </div>

        {/* CANTILEVERED 35MM PROJECTION SCREEN */}
        <div className="ps-projector-frame">
          <div className="ps-projector-top">
            <span>
              <span className="ps-tally-dot" style={{ marginRight: 7 }} />
              PROJECTING · {activePoster.reel}
            </span>
            <span>TC {timecode} · 24FPS</span>
          </div>

          <div className="ps-projector-video-wrap">
            <video
              ref={heroVideoRef}
              src="/media/hero-sizzle.mp4"
              autoPlay
              loop
              muted={heroMuted}
              playsInline
            />
          </div>

          <div className="ps-projector-bottom">
            <div className="ps-quick-reels">
              {MOVIE_POSTERS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`ps-reel-chip ${selectedTemplateId === p.id ? "active" : ""}`}
                  onClick={() => selectPoster(p, false)}
                >
                  {p.shortTitle}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="ps-btn-ghost"
              style={{ padding: "6px 12px", fontSize: 11 }}
              onClick={() => {
                const next = !heroMuted;
                setHeroMuted(next);
                if (heroVideoRef.current) heroVideoRef.current.muted = next;
                track("audio_toggle", { source: "hero_theater", muted: next ? 1 : 0 });
              }}
            >
              {heroMuted ? "Unmute Theater" : "Mute"}
            </button>
          </div>
        </div>
      </section>

      {/* 35MM SPROCKET FILMSTRIP */}
      <div className="ps-filmstrip" aria-hidden="true">
        <div className="ps-filmstrip-track">
          <span>★ FREE 5-SEC PREVIEW CLIP ($0)</span>
          <span>★ APPROVE EVERY FACE FIRST</span>
          <span>★ 9:16 REELS &amp; 16:9 CINEMA TV</span>
          <span>★ PLAYABLE STUDIO MOVIE SCORES</span>
          <span>★ NO SUBSCRIPTION TRAP</span>
          <span>★ FREE 5-SEC PREVIEW CLIP ($0)</span>
          <span>★ APPROVE EVERY FACE FIRST</span>
          <span>★ 9:16 REELS &amp; 16:9 CINEMA TV</span>
          <span>★ PLAYABLE STUDIO MOVIE SCORES</span>
        </div>
      </div>

      {/* STAGE 2: ASYMMETRIC LOBBY LIGHTBOX + SHOWTIMES RAIL */}
      <section id="poster-lobby">
        <div className="ps-section-head">
          <div>
            <span className="ps-kicker">Lobby Display · 6 Features Playing</span>
            <h2>Pick Tonight&apos;s Feature Film</h2>
          </div>
          <p className="ps-section-note">
            Every feature has its own shot list, photo tip, and soundtrack. Click any showtime on
            the right to inspect it in the glass case.
          </p>
        </div>

        <div className="ps-lobby-layout">
          {/* Illuminated Main Feature Case */}
          <div className="ps-spotlight-case">
            <div>
              <div className="ps-spotlight-media">
                <span className="ps-spotlight-stamp">NOW SELECTED · {activePoster.tag}</span>
                <img src={activePoster.img} alt={activePoster.title} />
              </div>

              <div className="ps-spotlight-meta">
                <div className="ps-spotlight-title-row">
                  <h3>{activePoster.title}</h3>
                  <span className="ps-spotlight-reel">{activePoster.reel} · 16:9 / 9:16</span>
                </div>

                <div className="ps-prep-grid">
                  <div className="ps-prep-box">
                    <div className="ps-prep-label">Inside This Mini-Movie</div>
                    <div className="ps-prep-text">{activePoster.shots}</div>
                  </div>
                  <div className="ps-prep-box">
                    <div className="ps-prep-label">Best Photo to Drop</div>
                    <div className="ps-prep-text">{activePoster.photoTip}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="ps-spotlight-actions">
              <button
                type="button"
                className="ps-btn-butter"
                onClick={() => selectPoster(activePoster, true)}
              >
                Cast Your Star in This Feature
              </button>
              <button
                type="button"
                className="ps-btn-ghost"
                onClick={() => toggleAudioPreview(selectedAudioTrack)}
              >
                {playingTrack === selectedAudioTrack ? "Stop Score Preview" : "Audition Movie Score"}
              </button>
            </div>
          </div>

          {/* Revival-House Showtimes Board */}
          <div className="ps-showtimes-board">
            <div className="ps-showtimes-head">
              <span>Tonight&apos;s Showtimes</span>
              <span>6 Reels</span>
            </div>

            {MOVIE_POSTERS.map((poster) => {
              const active = selectedTemplateId === poster.id;
              return (
                <button
                  key={poster.id}
                  type="button"
                  className={`ps-showtime-row ${active ? "active" : ""}`}
                  onClick={() => selectPoster(poster, false)}
                >
                  <img className="ps-showtime-thumb" src={poster.img} alt={poster.title} />
                  <div>
                    <div className="ps-showtime-code">
                      {poster.reel} · {poster.tag}
                    </div>
                    <div className="ps-showtime-title">{poster.title}</div>
                  </div>
                  <span className="ps-showtime-tag">{active ? "LOCKED" : "INSPECT"}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* STAGE 3: LETTERPRESS BOX OFFICE TICKETS */}
      <section id="box-office" className="ps-ticket-section">
        <div className="ps-section-head">
          <div>
            <span className="ps-kicker">Box Office · Admit One</span>
            <h2>Grab Your Theater Ticket</h2>
          </div>
          <p className="ps-section-note">
            Try the complimentary 5-second preview first, or grab a full HD multi-scene movie pass
            with no watermark.
          </p>
        </div>

        <div className="ps-ticket-grid">
          {(state?.pricing || []).map((tier, idx) => (
            <div key={tier.id} className={`ps-ticket ${idx === 2 ? "featured" : ""}`}>
              <div>
                <div className="ps-ticket-top-row">
                  <span className="ps-ticket-admit">
                    {tier.priceCents === 0 ? "COMPLIMENTARY" : "ADMIT ONE"}
                  </span>
                  <span className="ps-ticket-serial">NO. 000{idx + 1}</span>
                </div>
                <div className="ps-ticket-price">{tier.priceLabel}</div>
                <div className="ps-ticket-name">{tier.name}</div>
                <span className="ps-ticket-best">{TIER_BADGES[tier.id] || "FEATURE PASS"}</span>
              </div>
              <div className="ps-ticket-perf" />
              <div>
                <ul className="ps-ticket-list">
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

      {notice && (
        <div className="ps-notice" role="status">
          <span>{notice}</span>
          <button
            type="button"
            className="ps-btn-ghost"
            style={{ padding: "4px 9px", fontSize: 10 }}
            onClick={() => setNotice("")}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* STAGE 4: DIRECTOR'S BOOTH WITH PHYSICAL CLAPPERBOARD + LIVE TICKET STUB + JUKEBOX */}
      <section id="directors-booth" className="ps-booth-wrap">
        <div className="ps-clapper-stripes" aria-hidden="true" />
        <div className="ps-clapper-slate">
          <div>
            <strong>DIRECTOR&apos;S BOOTH</strong> · {activePoster.reel} · {activePoster.shortTitle}
          </div>
          <div className="ps-slate-steps">
            <span className="ps-slate-step done">01 Feature Picked</span>
            <span className={`ps-slate-step ${paidOrderId ? "done" : "active"}`}>
              02 {paidOrderId ? "Ticket Punched" : "Punch Ticket"}
            </span>
            <span className={`ps-slate-step ${activeJob ? "done" : paidOrderId ? "active" : ""}`}>
              03 Approve &amp; Roll
            </span>
          </div>
        </div>

        <div className="ps-booth-body">
          {/* LEFT: CASTING & SOUNDTRACK JUKEBOX */}
          <form onSubmit={handleCreateStoryboard}>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: 30, margin: "0 0 6px" }}>
              Cast Your Star &amp; Roll Camera
            </h2>
            <p style={{ color: "var(--muted)", fontSize: 13.5, marginTop: 0 }}>
              Tip for {activePoster.shortTitle}: {activePoster.photoTip}
            </p>

            <label className="ps-label">Star&apos;s Name</label>
            <input
              className="ps-input"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="e.g. Barnaby the Frenchie (or Mia & Jordan)"
              required
            />

            <label className="ps-label">Costume or Prop Detail (Optional)</label>
            <input
              className="ps-input"
              value={subjectNotes}
              onChange={(e) => setSubjectNotes(e.target.value)}
              placeholder="e.g. tan trench coat, red collar, tiny magnifying glass"
            />

            <label className="ps-label">Screen Format</label>
            <div className="ps-aspect-toggle">
              <button
                type="button"
                className={`ps-aspect-btn ${aspectRatio === "9:16" ? "active" : ""}`}
                onClick={() => setAspectRatio("9:16")}
              >
                <span className="ps-aspect-icon-v" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>9:16 Vertical</div>
                  <div style={{ fontSize: 11, color: "var(--muted)" }}>TikTok, Reels, Shorts</div>
                </div>
              </button>
              <button
                type="button"
                className={`ps-aspect-btn ${aspectRatio === "16:9" ? "active" : ""}`}
                onClick={() => setAspectRatio("16:9")}
              >
                <span className="ps-aspect-icon-h" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>16:9 Cinema</div>
                  <div style={{ fontSize: 11, color: "var(--muted)" }}>Widescreen TV &amp; YouTube</div>
                </div>
              </button>
            </div>

            <label className="ps-label">Soundtrack Jukebox (Click Play to Audition)</label>
            <div className="ps-jukebox">
              {(state?.audioTracks || []).map((tr) => {
                const isSelected = selectedAudioTrack === tr.filename;
                const isPlaying = playingTrack === tr.filename;
                return (
                  <div
                    key={tr.id}
                    className={`ps-track-pill ${isSelected ? "selected" : ""}`}
                    onClick={() => setSelectedAudioTrack(tr.filename)}
                  >
                    <span
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        fontWeight: isSelected ? 700 : 500
                      }}
                    >
                      {tr.label}
                    </span>
                    <button
                      type="button"
                      className={`ps-track-play ${isPlaying ? "playing" : ""}`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        toggleAudioPreview(tr.filename);
                      }}
                    >
                      {isPlaying ? "STOP" : "PLAY"}
                    </button>
                  </div>
                );
              })}
            </div>

            <label className="ps-label">Upload 1 to 5 Photos</label>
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
                  ? `${uploadedPhotos.length} photo(s) cast — drop more or click to add`
                  : "Drop phone photos right here, or click to browse"}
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

            {uploadedPhotos.length > 0 && (
              <div className="ps-thumb-strip">
                {uploadedPhotos.map((p, idx) => (
                  <div key={`${p.filename}-${idx}`} className="ps-thumb-item">
                    <img src={p.dataUrl} alt={p.filename} />
                    <button
                      type="button"
                      className="ps-thumb-remove"
                      aria-label={`Remove ${p.filename}`}
                      onClick={() =>
                        setUploadedPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: 20 }}>
              <button type="submit" className="ps-btn-butter" disabled={busy}>
                {busy ? "Developing Storyboard..." : "Develop Storyboard Frames"}
              </button>
            </div>
          </form>

          {/* RIGHT: LIVE MOVIE TICKET STUB + SCREENING ROOM */}
          <div>
            {/* Live Printable Movie Ticket Stub */}
            <div className="ps-live-stub">
              <span className={`ps-live-stub-stamp ${paidOrderId ? "punched" : ""}`}>
                {paidOrderId ? "PUNCHED · READY" : "UNPUNCHED"}
              </span>
              <div className="ps-ticket-admit">LIVE PRODUCTION STUB</div>
              <div
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: 22,
                  fontWeight: 800,
                  marginTop: 4,
                  paddingRight: 110
                }}
              >
                {subjectName.trim() || "Your Star"} in {activePoster.shortTitle}
              </div>
              <div className="ps-live-stub-grid">
                <div>
                  <div style={{ opacity: 0.6 }}>FORMAT</div>
                  <strong>{aspectRatio}</strong>
                </div>
                <div>
                  <div style={{ opacity: 0.6 }}>SCORE</div>
                  <strong>{activeTrackLabel.slice(0, 14)}</strong>
                </div>
                <div>
                  <div style={{ opacity: 0.6 }}>CAST PHOTOS</div>
                  <strong>{uploadedPhotos.length} / 5</strong>
                </div>
              </div>
            </div>

            <h3 style={{ fontFamily: "var(--font-display)", fontSize: 22, margin: "0 0 10px" }}>
              Screening Room &amp; Frame Approval
            </h3>

            {!activeJob ? (
              <div
                style={{
                  padding: 24,
                  border: "1px dashed rgba(247, 239, 224, 0.22)",
                  background: "#080912",
                  color: "var(--muted)",
                  fontSize: 13.5,
                  lineHeight: 1.65
                }}
              >
                Your storyboard contact sheet and finished movie premiere show up right here.
                Punch the <strong>$0 Free 5-Sec Preview</strong> ticket in the Box Office to test
                your own photo immediately.
              </div>
            ) : (
              <div>
                <div className="ps-contact-sheet">
                  {activeJob.candidateStills.map((st) => {
                    const sel = selectedStills.includes(st.id);
                    return (
                      <button
                        key={st.id}
                        type="button"
                        className={`ps-contact-frame ${sel ? "selected" : ""}`}
                        onClick={() => toggleStill(st.id)}
                      >
                        <img src={st.publicUrl} alt={st.angleLabel} style={{ width: "100%", display: "block" }} />
                        <div style={{ padding: "6px 8px", fontSize: 11, fontFamily: "var(--font-mono)" }}>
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
                        border: "2px solid var(--brass)"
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

      {/* LOCKED NVESTED REALITY LLC FOOTER */}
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
