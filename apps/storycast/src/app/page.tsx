"use client";

import { useEffect, useRef, useState } from "react";
import type { AnimationStyle, AudioTrackOption, PricingTier } from "@p2v/core";

interface PublicTemplate {
  id: string;
  title: string;
  tagline: string;
  priceDisplay: string;
  thumbnailUrl: string;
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
  aspectRatio: "16:9" | "9:16";
  animationStyle: AnimationStyle;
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
  subjects: Array<{ id: string; name: string; photoCount: number }>;
  orders: PublicOrder[];
  shoots: PublicShoot[];
}

interface UploadedFamilyPhoto {
  filename: string;
  mimeType: string;
  dataUrl: string;
}

const WITTY_LINES = [
  "Convincing the North Pole elves not to photobomb Scene 2...",
  "Fluffing the animated snow and polishing the sleigh bells...",
  "Teaching the snowman to wave without dropping his carrot nose...",
  "Checking every smile so every frame looks picture-perfect...",
  "Cueing your holiday soundtrack and warming up the projector...",
  "Wrapping your keepsake movie in crisp HD before bedtime..."
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

const DEFAULT_GIFT_NOTE =
  "May this story remind you how deeply you are loved — tonight, this holiday season, and every year to come.";

const GIFT_RELATIONS = [
  "Mom & Dad",
  "Mom",
  "Dad",
  "Grandma",
  "Grandpa",
  "Nana",
  "Papa",
  "Aunt",
  "Uncle",
  "Sister",
  "Brother",
  "Godmother",
  "Godfather",
  "Family Friend",
  "Santa",
  "Custom"
];

function formatGiftPreview(relation: string, name: string): string {
  const rel = relation.trim();
  const nm = name.trim().replace(/^from\s+/i, "").trim();
  if (!rel && !nm) return "";
  if (!rel || rel === "Custom") return nm ? `From ${nm}` : "";
  if (!nm) return `From ${rel}`;
  if (nm.toLowerCase().startsWith(rel.toLowerCase())) return `From ${nm}`;
  return `From ${rel} ${nm}`;
}

export default function StoryCastProdPage() {
  const [state, setState] = useState<PublicState | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  // Consumer choices ONLY: Theme, Animation Style, Screen Format, Media Bundle, Soundtrack, Family Photo
  const [selectedTemplateId, setSelectedTemplateId] = useState("story-visit-santa");
  const [animationStyle, setAnimationStyle] = useState<AnimationStyle>("3d_animated");
  const [aspectRatio, setAspectRatio] = useState<"16:9" | "9:16">("16:9");
  const [selectedPlanId, setSelectedPlanId] = useState("story-christmas-short");
  const [selectedAudioTrack, setSelectedAudioTrack] = useState("christmas_sleigh_bells.mp3");

  // Payment Gate state
  const [paidOrderId, setPaidOrderId] = useState<string>("");
  const [maxClipsAllowed, setMaxClipsAllowed] = useState<number>(6);
  const [addColoringBook, setAddColoringBook] = useState<boolean>(false);

  // Family Photo Upload + Free First-Look Preview + Email Capture + Gift Personalization
  const [familyName, setFamilyName] = useState("");
  const [childName, setChildName] = useState("");
  const [familyNotes, setFamilyNotes] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [giftFromRelation, setGiftFromRelation] = useState("Mom & Dad");
  const [giftFromName, setGiftFromName] = useState("");
  const [giftNote, setGiftNote] = useState(DEFAULT_GIFT_NOTE);
  const [uploadedPhotos, setUploadedPhotos] = useState<UploadedFamilyPhoto[]>([]);
  const [freePreviewUrl, setFreePreviewUrl] = useState<string>("");
  const [previewBusy, setPreviewBusy] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);
  const [heroMuted, setHeroMuted] = useState(true);

  // Hardcover Print-on-Demand (Lulu) shipping form state
  const [showPrintForm, setShowPrintForm] = useState(false);
  const [shipName, setShipName] = useState("");
  const [shipStreet, setShipStreet] = useState("");
  const [shipCity, setShipCity] = useState("");
  const [shipState, setShipState] = useState("");
  const [shipZip, setShipZip] = useState("");
  const [shipPhone, setShipPhone] = useState("");
  const [printStatus, setPrintStatus] = useState("");

  // Active Storyboard & Movie
  const [activeJobId, setActiveJobId] = useState("");
  const [selectedStills, setSelectedStills] = useState<string[]>([]);
  const [isSubmittingMovie, setIsSubmittingMovie] = useState(false);
  const [wittyIndex, setWittyIndex] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  async function refresh() {
    const res = await fetch("/api/state", { cache: "no-store" });
    const data = (await res.json()) as PublicState;
    setState(data);

    // Pick up order_id + session_id from URL return if returning from Stripe Checkout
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
            const verifyRes = await fetch("/api/checkout/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ orderId: urlOrder, sessionId: urlSession || undefined })
            });
            if (verifyRes.ok) {
              const verified = (await verifyRes.json()) as { order: PublicOrder };
              setPaidOrderId(verified.order.id);
              setMaxClipsAllowed(verified.order.maxClips);
              setNotice(`Payment confirmed! ${verified.order.planName} is unlocked and ready for your photo.`);
            }
          } catch {
            // Keep locked if verification fails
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
  const isAnimating = isSubmittingMovie || activeJob?.status === "rendering_motion";

  useEffect(() => {
    if (!isAnimating) {
      setElapsedSec(0);
      return;
    }
    const tick = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    const quip = setInterval(() => setWittyIndex((i) => (i + 1) % WITTY_LINES.length), 4000);
    return () => {
      clearInterval(tick);
      clearInterval(quip);
    };
  }, [isAnimating]);

  useEffect(() => {
    if (!activeJob || activeJob.status !== "rendering_motion") return;
    const poller = setInterval(async () => {
      try {
        const res = await fetch(`/api/shoots/${activeJob.id}/sync`, { method: "POST" });
        if (!res.ok) return;
        const data = await res.json();
        if (data.shoot?.status === "assembled") {
          setNotice("Your animated family movie is ready to watch and download!");
        }
        await refresh();
      } catch {
        // Keep checking silently
      }
    }, 8000);
    return () => clearInterval(poller);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeJob?.id, activeJob?.status]);

  async function ingestFiles(fileList: FileList | File[]) {
    const images = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (images.length === 0) {
      setNotice("Please drop PNG, JPG, or WEBP family photos.");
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
    setNotice(`Added ${decoded.length} family photo(s).`);
  }

  async function handleCheckoutUnlock(planId: string) {
    setSelectedPlanId(planId);
    setBusy(true);
    setNotice("Preparing your Holiday Media Bundle checkout...");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, addColoringBook })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (data.checkout.mode === "stripe_live" && data.checkout.checkoutUrl) {
        window.location.href = data.checkout.checkoutUrl;
        return;
      }

      if (data.checkout.orderId) {
        setPaidOrderId(data.checkout.orderId);
        setMaxClipsAllowed(
          planId === "story-free-preview" ? 1 : planId === "story-mini-reel" ? 3 : 6
        );
        setNotice(
          planId === "story-free-preview"
            ? "Free 5-Second Preview unlocked! Upload your family photo above to generate and animate your 5-second preview clip."
            : `Bundle unlocked (${data.checkout.planName}). Now upload your family photo above to begin!`
        );
        await refresh();
        document.getElementById("step-upload")?.scrollIntoView({ behavior: "smooth" });
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Checkout could not be started.");
    } finally {
      setBusy(false);
    }
  }

  async function handleFreePreview() {
    if (!customerEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setNotice("Enter your email address so we can save your Free First-Look preview.");
      return;
    }
    if (uploadedPhotos.length === 0) {
      setNotice("Drop at least one photo of your family, kids, or pet first to see your free preview.");
      return;
    }
    setPreviewBusy(true);
    setNotice("Creating your free First-Look preview (1 illustrated scene) — takes about 15 seconds...");
    try {
      const subjRes = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: familyName.trim() || "Our Family",
          identityLock:
            familyNotes.trim() ||
            `Warm smiling family members shown in the uploaded photo(s), wearing cozy festive outfits`,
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

      const prevRes = await fetch("/api/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectCardId: subjData.subject.id,
          templateId: selectedTemplateId,
          aspectRatio,
          animationStyle,
          email: customerEmail.trim(),
          dedication: giftNote.trim() || undefined
        })
      });
      const prevData = await prevRes.json();
      if (!prevRes.ok) throw new Error(prevData.error);

      setFreePreviewUrl(prevData.preview.publicUrl);
      setNotice("Your Free First Look is ready below! Love how your family looks? Unlock your 3-Min or 5-Min movie bundle right below in Step 4.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not create your free preview.");
    } finally {
      setPreviewBusy(false);
    }
  }

  async function handleCreateStoryboard(e: React.FormEvent) {
    e.preventDefault();
    if (!paidOrderId) {
      setNotice("Try your Free First Look above, or unlock a movie bundle in Step 4 to generate all 6 scenes.");
      document.getElementById("step-bundles")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (uploadedPhotos.length === 0) {
      setNotice("Please drop at least one photo of your family or kids first.");
      return;
    }
    setBusy(true);
    setNotice("Illustrating your personalized animated storyboard scenes — this takes about 25 seconds...");
    try {
      const subjRes = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: familyName.trim() || "Our Family",
          identityLock:
            familyNotes.trim() ||
            `Warm smiling family members shown in the uploaded photo(s), wearing cozy festive outfits`,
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
          animationStyle,
          childName: childName.trim() || undefined,
          dedication: giftNote.trim() || undefined,
          giftFromRelation: giftFromRelation.trim() || undefined,
          giftFromName: giftFromName.trim() || undefined,
          giftNote: giftNote.trim() || undefined,
          customerEmail: customerEmail.trim() || undefined
        })
      });
      const shootData = await shootRes.json();
      if (!shootRes.ok) throw new Error(shootData.error);

      setActiveJobId(shootData.shoot.id);
      setSelectedStills([]);
      setNotice(
        `Your 6 illustrated scenes are ready! Tap up to ${maxClipsAllowed} favorite scenes below to animate your movie.`
      );
      await refresh();
      document.getElementById("step-approve")?.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not create your storyboard scenes.");
    } finally {
      setBusy(false);
    }
  }

  function toggleStill(stillId: string) {
    setSelectedStills((prev) =>
      prev.includes(stillId)
        ? prev.filter((x) => x !== stillId)
        : [...prev, stillId].slice(0, maxClipsAllowed)
    );
  }

  async function handleAnimateMovie(jobId: string) {
    if (!paidOrderId) {
      setNotice("Please unlock a Media Bundle in Step 1 before animating your movie.");
      document.getElementById("step-bundles")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (selectedStills.length === 0) {
      setNotice("Tap at least 1 favorite scene above before animating.");
      return;
    }
    setBusy(true);
    setIsSubmittingMovie(true);
    setNotice("Bringing your approved scenes to life with holiday magic...");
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

      setNotice("Your scenes are animating now — your finished movie will appear automatically right below.");
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not animate your movie.");
    } finally {
      setBusy(false);
      setIsSubmittingMovie(false);
    }
  }

  const activeIsWide = (activeJob?.aspectRatio || aspectRatio) === "16:9";
  const pendingTotal = activeJob?.pendingCount || selectedStills.length || 1;
  const pendingDone = activeJob?.completedCount || 0;
  const progressPct = isAnimating
    ? Math.min(94, Math.max(14, Math.round(((pendingDone + 0.35) / pendingTotal) * 100)))
    : 100;

  return (
    <>
      <div className="snow-layer" aria-hidden="true" />

      <main className="story-shell">
        <header className="topbar">
          <a href="#" className="brand" aria-label="CasualMemories Home">
            <img
              src="/brand/casualmemories-mark.svg"
              alt=""
              className="brand-mark"
              width={40}
              height={40}
            />
            <span className="brand-wordmark">
              Casual<span className="brand-wordmark-accent">Memories</span>
            </span>
          </a>
          <nav className="nav-links">
            <a href="#step-themes">Stories</a>
            <a href="#step-bundles">Pricing</a>
            <a href="#step-faq">FAQ</a>
            {paidOrderId ? (
              <span className="badge paid">Bundle Unlocked</span>
            ) : (
              <a href="#step-bundles">
                <button type="button" style={{ padding: "8px 14px", fontSize: 13 }}>
                  Make Your Movie
                </button>
              </a>
            )}
          </nav>
        </header>

        {/* Cinematic Hero */}
        <section className="hero-cinema">
          <div>
            <span className="badge warm">Free First-Look Preview · Whole Family Cast</span>
            <h1>Turn your family photos into a 3-to-5 minute animated movie.</h1>
            <p>
              Not a single-kid face swap. Upload casual photos of your kids, parents, and even the
              family dog, see a free First-Look preview before you pay, and download a 1-to-5 minute
              keepsake movie with music — ready for the living-room TV or texting the grandparents.
            </p>
            <div style={{ marginTop: 22, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <a href="#step-upload">
                <button type="button">Try Your Free First Look</button>
              </a>
              <a href="#step-bundles">
                <button type="button" className="secondary">
                  See 3-Min & 5-Min Bundles
                </button>
              </a>
            </div>
            <div className="trust-strip">
              <span className="trust-pill">Free 1-still preview first</span>
              <span className="trust-pill">Whole family (kids, parents & pets)</span>
              <span className="trust-pill">Up to 5-min keepsake movies</span>
              <span className="trust-pill">Ready in minutes</span>
            </div>
          </div>

          <div className="hero-video-wrap">
            <span className="hero-float-pill">Real CasualMemories Sample · Made from 1 Photo</span>
            <button
              type="button"
              className="hero-sound-btn"
              onClick={() => {
                const nextMuted = !heroMuted;
                setHeroMuted(nextMuted);
                if (heroVideoRef.current) {
                  heroVideoRef.current.muted = nextMuted;
                  if (!nextMuted) {
                    void heroVideoRef.current.play();
                  }
                }
              }}
              aria-label={heroMuted ? "Unmute sample video" : "Mute sample video"}
            >
              {heroMuted ? "🔇 Tap for Sound" : "🔊 Sound On"}
            </button>
            <video
              ref={heroVideoRef}
              autoPlay
              muted={heroMuted}
              loop
              playsInline
              src="/media/hero-sizzle.mp4?v=3"
            />
          </div>
        </section>

        {notice && <div className="status-bar">{notice}</div>}

        {/* STEP 1: Story Theme Gallery (with real generated thumbnails) */}
        <section id="step-themes" className="section-card">
          <span className="step-eyebrow">Step 1 · Choose Your World</span>
          <h2>Pick a Holiday or Adventure Story</h2>
          <p className="section-sub">
            Start with our Christmas favorites or choose a year-round bedtime adventure.
          </p>

          <div className="theme-grid">
            {state?.templates.map((tpl) => (
              <button
                type="button"
                key={tpl.id}
                className={`theme-card ${selectedTemplateId === tpl.id ? "active" : ""}`}
                onClick={() => setSelectedTemplateId(tpl.id)}
              >
                <img src={tpl.thumbnailUrl} alt={tpl.title} />
                <div className="theme-card-body">
                  <div className="theme-card-title">{tpl.title}</div>
                  <div className="theme-card-desc">{tpl.tagline}</div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* STEP 2: Visual Animation Style & Screen Format Previews */}
        <section className="section-card">
          <span className="step-eyebrow">Step 2 · Look & Screen Format</span>
          <h2>Choose Your Animation Style & Screen Shape</h2>
          <p className="section-sub">
            Preview both hand-crafted animation looks and pick whether you are playing on the TV or sharing on phones.
          </p>

          <div className="visual-choice-grid">
            <button
              type="button"
              className={`style-preview-card ${animationStyle === "3d_animated" ? "active" : ""}`}
              onClick={() => setAnimationStyle("3d_animated")}
            >
              <img src="/themes/style-3d-animated.jpg" alt="3D Animated Feature Preview" />
              <div className="theme-card-body">
                <div className="theme-card-title">3D Animated Feature</div>
                <div className="theme-card-desc">
                  Big-screen theatrical 3D warmth, glowing lantern light, and expressive character animation.
                </div>
              </div>
            </button>

            <button
              type="button"
              className={`style-preview-card ${animationStyle === "2d_storybook" ? "active" : ""}`}
              onClick={() => setAnimationStyle("2d_storybook")}
            >
              <img src="/themes/style-2d-storybook.jpg" alt="2D Hand-Painted Storybook Preview" />
              <div className="theme-card-body">
                <div className="theme-card-title">2D Hand-Painted Storybook</div>
                <div className="theme-card-desc">
                  Classic watercolor and gouache picture-book charm brought softly to life.
                </div>
              </div>
            </button>
          </div>

          <div className="visual-choice-grid" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`style-preview-card ${aspectRatio === "16:9" ? "active" : ""}`}
              onClick={() => setAspectRatio("16:9")}
            >
              <div className="format-diagram">
                <div className="frame-tv">16:9 Widescreen</div>
              </div>
              <div className="theme-card-body">
                <div className="theme-card-title">16:9 Living-Room TV & YouTube</div>
                <div className="theme-card-desc">
                  Full widescreen cinema framing — ideal for casting to the TV on Christmas morning.
                </div>
              </div>
            </button>

            <button
              type="button"
              className={`style-preview-card ${aspectRatio === "9:16" ? "active" : ""}`}
              onClick={() => setAspectRatio("9:16")}
            >
              <div className="format-diagram">
                <div className="frame-phone">9:16</div>
              </div>
              <div className="theme-card-body">
                <div className="theme-card-title">9:16 Family Text, Reels & TikTok</div>
                <div className="theme-card-desc">
                  Full-screen vertical framing built for texting grandparents and sharing on social.
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* STEP 3: Upload Family Photo & Free First Look (Data-First Funnel) */}
        <section id="step-upload" className="section-card">
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <div>
              <span className="step-eyebrow">Step 3 · Cast Your Whole Family</span>
              <h2>Upload Your Family Photos & See Your Free First Look</h2>
            </div>
            {paidOrderId ? (
              <span className="badge paid">Order {paidOrderId} Unlocked</span>
            ) : (
              <span className="badge warm">Free 1-Still Preview · No Card Needed</span>
            )}
          </div>
          <p className="section-sub">
            Drop 1 to 5 bright phone photos of your kids, parents, grandparents, or family pet — everyone stars together in the same narrated story.
          </p>

          <form onSubmit={handleCreateStoryboard}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
              <div>
                <label>Child&apos;s Name (personalizes movie, storybook & coloring book)</label>
                <input
                  value={childName}
                  onChange={(e) => setChildName(e.target.value)}
                  placeholder="e.g. Leo (or Emma & Noah)"
                />
              </div>
              <div>
                <label>Who is starring? (spoken by our narrator)</label>
                <input
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  placeholder="e.g. Mom, Dad & Little Leo"
                  required
                />
              </div>
              <div>
                <label>Your Email (to save your Free First Look)</label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>
              <div>
                <label>Optional Outfit or Pet Note</label>
                <input
                  value={familyNotes}
                  onChange={(e) => setFamilyNotes(e.target.value)}
                  placeholder="e.g. wearing red sweaters with our golden retriever"
                />
              </div>
            </div>

            {/* Gift Personalization: From Relation + Name + Personal Note */}
            <div
              style={{
                marginTop: 14,
                marginBottom: 16,
                padding: "16px 18px",
                borderRadius: 16,
                background: "rgba(255,255,255,0.035)",
                border: "1px solid rgba(223,162,45,0.28)"
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 10
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 14, color: "#f5d08a" }}>
                  Gift Dedication Plate (Printed Inside the Storybook &amp; Coloring Book)
                </div>
                {formatGiftPreview(giftFromRelation, giftFromName) && (
                  <span className="badge warm" style={{ fontSize: 12 }}>
                    Signature Preview: &ldquo;{formatGiftPreview(giftFromRelation, giftFromName)}&rdquo;
                  </span>
                )}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                <div>
                  <label>Who is this gift from? (Relation)</label>
                  <select
                    value={giftFromRelation}
                    onChange={(e) => setGiftFromRelation(e.target.value)}
                  >
                    {GIFT_RELATIONS.map((rel) => (
                      <option key={rel} value={rel}>
                        {rel}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label>Your Name (optional — e.g. Bill → &ldquo;From Uncle Bill&rdquo;)</label>
                  <input
                    value={giftFromName}
                    onChange={(e) => setGiftFromName(e.target.value)}
                    placeholder={
                      giftFromRelation === "Mom & Dad"
                        ? "Leave blank for 'From Mom & Dad' or add names"
                        : `e.g. Bill (prints as From ${giftFromRelation === "Custom" ? "Bill" : `${giftFromRelation} Bill`})`
                    }
                  />
                </div>
              </div>

              <div style={{ marginTop: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <label style={{ marginBottom: 4 }}>Personal Note (pre-filled with a timeless keepsake note)</label>
                  {giftNote !== DEFAULT_GIFT_NOTE && (
                    <button
                      type="button"
                      onClick={() => setGiftNote(DEFAULT_GIFT_NOTE)}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#f5d08a",
                        fontSize: 12,
                        cursor: "pointer",
                        textDecoration: "underline",
                        padding: 0
                      }}
                    >
                      Reset to default note
                    </button>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={giftNote}
                  onChange={(e) => setGiftNote(e.target.value)}
                  placeholder={DEFAULT_GIFT_NOTE}
                />
              </div>
            </div>

            <label>Family Photos (Drag & Drop or Click)</label>
            <div
              className={`dropzone ${isDragging ? "dragging" : ""}`}
              onClick={() => fileInputRef.current?.click()}
              onDragEnter={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!isDragging) setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) {
                  void ingestFiles(e.dataTransfer.files);
                }
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 15 }}>
                {isDragging ? "Drop your photos right here" : "Drag & drop family photos here, or click to browse"}
              </div>
              <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 4 }}>
                PNG, JPG, or WEBP · Clear, smiling faces in good light work best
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
              <div className="thumb-strip">
                {uploadedPhotos.map((photo, idx) => (
                  <div key={`${photo.filename}-${idx}`} className="thumb-item">
                    <button
                      type="button"
                      className="thumb-remove"
                      onClick={() => setUploadedPhotos((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                    <img src={photo.dataUrl} alt={photo.filename} />
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: 18, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              <button
                type="button"
                className={paidOrderId ? "secondary" : ""}
                onClick={() => void handleFreePreview()}
                disabled={previewBusy || busy || uploadedPhotos.length === 0}
              >
                {previewBusy ? "Generating Free Preview..." : "See Free First Look (1 Still)"}
              </button>
              <button type="submit" disabled={busy || previewBusy || !paidOrderId || uploadedPhotos.length === 0}>
                {busy ? "Creating Your 6-Scene Storyboard..." : "Create Full 6-Scene Storyboard"}
              </button>
            </div>
          </form>

          {freePreviewUrl && (
            <div
              style={{
                marginTop: 22,
                padding: 18,
                borderRadius: 16,
                border: "1px solid var(--line)",
                background: "var(--panel-warm)",
                display: "flex",
                gap: 20,
                flexWrap: "wrap",
                alignItems: "center"
              }}
            >
              <img
                src={freePreviewUrl}
                alt="Free First Look Preview"
                style={{
                  width: aspectRatio === "16:9" ? 360 : 210,
                  maxWidth: "100%",
                  borderRadius: 12,
                  boxShadow: "0 10px 24px rgba(20,27,45,0.14)"
                }}
              />
              <div style={{ maxWidth: 420 }}>
                <span className="badge warm">Your Free First Look</span>
                <h3 style={{ margin: "10px 0 6px", fontFamily: "var(--font-display), Georgia, serif" }}>
                  Love how your family looks?
                </h3>
                <p style={{ margin: "0 0 14px", fontSize: 14, color: "var(--muted)" }}>
                  Unlock a 1-Minute, 3-Minute, or 5-Minute narrated movie bundle right below to remove the
                  preview watermark, generate all 6 scenes, and bring your story to life.
                </p>
                {!paidOrderId && (
                  <a href="#step-bundles">
                    <button type="button">Unlock Full Movie Bundle Below</button>
                  </a>
                )}
              </div>
            </div>
          )}
        </section>

        {/* STEP 4: Media Bundle & Soundtrack */}
        <section id="step-bundles" className="section-card">
          <span className="step-eyebrow">Step 4 · Soundtrack & Movie Bundle</span>
          <h2>Choose Your Music & Unlock Your 1-, 3-, or 5-Minute Narrated Movie</h2>
          <p className="section-sub">
            Includes warm storyteller narration speaking your child&apos;s & family&apos;s names, custom closing dedication, and orchestral music.{" "}
            <a
              href="/samples/CasualMemories_Sample_Storybook_Leo.pdf"
              target="_blank"
              rel="noreferrer"
              style={{ color: "var(--crimson)", fontWeight: 700, textDecoration: "underline", marginRight: 12 }}
            >
              Preview Sample Keepsake Storybook PDF
            </a>
            <a
              href="/samples/CasualMemories_Sample_Coloring_Book_Leo.pdf"
              target="_blank"
              rel="noreferrer"
              style={{ color: "var(--crimson)", fontWeight: 700, textDecoration: "underline" }}
            >
              Preview Sample Coloring Book PDF
            </a>
          </p>

          <div className="trust-strip" style={{ marginTop: 0, marginBottom: 18 }}>
            <span className="trust-pill">One-Time Payment · Zero Subscriptions</span>
            <span className="trust-pill">Ready in Minutes (No 24-Hr Wait)</span>
            <span className="trust-pill">3-Day Free Remake Guarantee</span>
          </div>

          <div
            style={{
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
              alignItems: "center",
              marginBottom: 22,
              padding: "14px 16px",
              borderRadius: 14,
              background: "var(--panel-warm)",
              border: "1px solid var(--line)"
            }}
          >
            <strong style={{ fontSize: 14 }}>Movie Soundtrack:</strong>
            <select
              style={{ width: "auto", minWidth: 240 }}
              value={selectedAudioTrack}
              onChange={(e) => setSelectedAudioTrack(e.target.value)}
            >
              {state?.audioTracks.map((track) => (
                <option key={track.id} value={track.filename}>
                  {track.label}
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

          <label
            style={{
              display: "flex",
              gap: 12,
              alignItems: "flex-start",
              padding: "14px 16px",
              marginBottom: 20,
              borderRadius: 14,
              border: addColoringBook ? "2px solid var(--accent)" : "1px dashed var(--line)",
              background: "var(--panel-warm)",
              cursor: "pointer"
            }}
          >
            <input
              type="checkbox"
              checked={addColoringBook}
              onChange={(e) => setAddColoringBook(e.target.checked)}
              style={{ width: 18, height: 18, marginTop: 2, flexShrink: 0 }}
            />
            <div style={{ fontSize: 13.5 }}>
              <strong>+$7.99 Order Bump · Add Printable Family Coloring &amp; Activity Book PDF</strong>
              <span className="badge warm" style={{ marginLeft: 8 }}>
                FREE with 3-Story Pack
              </span>
              <div style={{ color: "var(--muted)", marginTop: 3 }}>
                Instant 8.5×11&quot; home-printer PDF converting all 6 of your family&apos;s scenes into black-and-white
                coloring pages plus a bonus &quot;Draw Your Own Ending&quot; page.
              </div>
            </div>
          </label>

          <div className="bundle-grid">
            {state?.pricing.map((tierItem) => {
              const isSelected = selectedPlanId === tierItem.id;
              return (
                <div key={tierItem.id} className={`bundle-card ${isSelected ? "selected" : ""}`}>
                  <div>
                    <div className="bundle-header">
                      <h3 style={{ margin: 0, fontFamily: "var(--font-display), Georgia, serif" }}>
                        {tierItem.name}
                      </h3>
                      {tierItem.badge && (
                        <span className="badge warm" style={{ whiteSpace: "nowrap", flexShrink: 0 }}>
                          {tierItem.badge}
                        </span>
                      )}
                    </div>
                    <div className="bundle-price">{tierItem.priceLabel}</div>
                    <ul style={{ paddingLeft: 18, margin: "0 0 18px", fontSize: 13.5, color: "var(--muted)" }}>
                      {tierItem.features.map((f) => (
                        <li key={f} style={{ marginBottom: 5 }}>
                          {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCheckoutUnlock(tierItem.id)}
                    disabled={busy}
                  >
                    {paidOrderId && isSelected
                      ? tierItem.priceCents === 0
                        ? "Free 5s Preview Active ✓"
                        : "Unlocked — Create Storyboard Above"
                      : tierItem.priceCents === 0
                        ? "Try Free 5-Sec Preview"
                        : `Unlock ${tierItem.priceLabel} One-Time Bundle`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* STEP 5: Approve Favorite Scenes & Watch Movie */}
        {activeJob && (
          <section id="step-approve" className="section-card">
            <span className="step-eyebrow">Step 5 · Final Touch</span>
            <h2>Approve Your Favorite Scenes & Watch Your Movie</h2>
            <p className="section-sub">
              Tap up to {maxClipsAllowed} favorite illustrated scenes below, then click Animate.
            </p>

            <div className={activeIsWide ? "still-grid-wide" : "still-grid-tall"}>
              {activeJob.candidateStills.map((still) => {
                const isSelected = selectedStills.includes(still.id);
                return (
                  <button
                    type="button"
                    key={still.id}
                    className={`still-tile ${activeIsWide ? "wide" : "tall"} ${isSelected ? "selected" : ""}`}
                    onClick={() => toggleStill(still.id)}
                  >
                    <img src={still.publicUrl} alt={still.angleLabel} />
                    <div className="still-meta">
                      <strong>{isSelected ? "SELECTED · " : ""}</strong>
                      {still.angleLabel}
                    </div>
                  </button>
                );
              })}
            </div>

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              <button
                type="button"
                onClick={() => handleAnimateMovie(activeJob.id)}
                disabled={busy || !paidOrderId || selectedStills.length === 0}
              >
                {busy
                  ? "Starting Animation..."
                  : `Animate ${selectedStills.length} Selected Scene(s)`}
              </button>
            </div>

            {isAnimating ? (
              <div style={{ marginTop: 22 }}>
                <div className={`video-placeholder ${activeIsWide ? "wide" : "tall"}`}>
                  <div className="reel-spinner" />
                  <div style={{ fontWeight: 700, fontSize: 15, maxWidth: 400 }}>
                    {WITTY_LINES[wittyIndex]}
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${progressPct}%` }} />
                  </div>
                  <div style={{ fontSize: 12.5, opacity: 0.85 }}>
                    {pendingDone}/{pendingTotal} scene(s) ready · Elapsed {elapsedSec}s
                  </div>
                  <div style={{ fontSize: 11.5, opacity: 0.68 }}>
                    Your finished holiday movie will appear here automatically.
                  </div>
                </div>
              </div>
            ) : (
              activeJob.assembly && (
                <div style={{ marginTop: 24, display: "flex", gap: 22, flexWrap: "wrap", alignItems: "flex-start" }}>
                  <video
                    className={activeIsWide ? "video-wide" : "video-tall"}
                    controls
                    playsInline
                    src={activeJob.assembly.publicUrl}
                  />
                  <div>
                    <h3 style={{ marginTop: 0, fontFamily: "var(--font-display), Georgia, serif" }}>
                      Your Family Movie Is Ready
                    </h3>
                    <p style={{ margin: "4px 0 16px", fontSize: 14, color: "var(--muted)" }}>
                      Full HD ({activeJob.assembly.resolution}) · {activeJob.assembly.durationSec}s with holiday soundtrack.
                    </p>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
                      <a href={activeJob.assembly.publicUrl} download>
                        <button type="button">Download Movie MP4</button>
                      </a>
                      <a href={`/api/shoots/${activeJob.id}/storybook`} download>
                        <button type="button" className="secondary">
                          Download Keepsake Storybook (PDF)
                        </button>
                      </a>
                      <a href={`/api/shoots/${activeJob.id}/coloring-book`} download>
                        <button type="button" className="secondary">
                          Download Coloring Book (PDF)
                        </button>
                      </a>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => setShowPrintForm((v) => !v)}
                      >
                        {showPrintForm ? "Hide Hardcover Order Form" : "Order Printed Hardcover Book"}
                      </button>
                    </div>

                    {showPrintForm && (
                      <div
                        style={{
                          marginTop: 12,
                          padding: 16,
                          borderRadius: 14,
                          border: "1px solid var(--line)",
                          background: "var(--panel-warm)",
                          maxWidth: 460
                        }}
                      >
                        <strong style={{ display: "block", marginBottom: 6, fontSize: 14.5 }}>
                          8.5×8.5&quot; Hardcover Keepsake Storybook (24 Pages)
                        </strong>
                        <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "var(--muted)" }}>
                          Enter your shipping address to send your print-ready hardcover book directly to our print partner.
                        </p>
                        <input
                          placeholder="Full Name"
                          value={shipName}
                          onChange={(e) => setShipName(e.target.value)}
                          style={{ marginBottom: 8 }}
                        />
                        <input
                          placeholder="Street Address"
                          value={shipStreet}
                          onChange={(e) => setShipStreet(e.target.value)}
                          style={{ marginBottom: 8 }}
                        />
                        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.7fr 0.9fr", gap: 8, marginBottom: 8 }}>
                          <input placeholder="City" value={shipCity} onChange={(e) => setShipCity(e.target.value)} />
                          <input placeholder="State (e.g. TX)" value={shipState} onChange={(e) => setShipState(e.target.value)} />
                          <input placeholder="ZIP" value={shipZip} onChange={(e) => setShipZip(e.target.value)} />
                        </div>
                        <input
                          placeholder="Phone Number (for delivery updates)"
                          value={shipPhone}
                          onChange={(e) => setShipPhone(e.target.value)}
                          style={{ marginBottom: 10 }}
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setPrintStatus("Preparing print-ready 24-page hardcover files...");
                            try {
                              const res = await fetch(`/api/shoots/${activeJob.id}/print-book`, {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  orderId: paidOrderId,
                                  shippingAddress: {
                                    name: shipName,
                                    street1: shipStreet,
                                    city: shipCity,
                                    state_code: shipState,
                                    postal_code: shipZip,
                                    country_code: "US",
                                    phone_number: shipPhone
                                  }
                                })
                              });
                              const data = await res.json();
                              if (!res.ok) throw new Error(data.error);
                              setPrintStatus(`Hardcover book submitted! Reference: ${data.printJob.printJobId} (${data.printJob.status})`);
                            } catch (err) {
                              setPrintStatus(err instanceof Error ? err.message : "Could not submit hardcover print order.");
                            }
                          }}
                        >
                          Submit Hardcover Print Order
                        </button>
                        {printStatus && (
                          <p style={{ margin: "10px 0 0", fontSize: 12.5, color: "var(--ink)" }}>{printStatus}</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            )}
          </section>
        )}

        {/* FAQ */}
        <section id="step-faq" className="section-card">
          <h2>Questions Parents Ask</h2>
          <div className="faq-grid">
            <div className="faq-item">
              <h4>What kind of photo works best?</h4>
              <p>
                Any bright everyday smartphone photo where faces are clear and looking forward. You can upload one
                family photo or separate shots of each parent, child, and pet.
              </p>
            </div>
            <div className="faq-item">
              <h4>Can I see how my family looks before paying?</h4>
              <p>
                Yes. Upload your photos and tap &quot;See Free First Look&quot; to preview one watermarked
                illustrated scene for free. Once you unlock a bundle, you still approve all 6 scenes before
                your 1-to-5 minute movie animates.
              </p>
            </div>
            <div className="faq-item">
              <h4>Can my whole family star together, not just one child?</h4>
              <p>
                Yes. Unlike single-kid face-swap videos, CasualMemories illustrates your kids, parents,
                grandparents, and even your family pet together in the same animated world.
              </p>
            </div>
            <div className="faq-item">
              <h4>Are our family photos private?</h4>
              <p>
                Yes. Your photos are used solely to create your family&apos;s movie and are never shared publicly.
                Reach us anytime at admin@Nvestedreality.com.
              </p>
            </div>
          </div>
        </section>

        <footer>
          <div className="footer-brand">
            <img
              src="/brand/nvested-reality-white.svg"
              alt="NVESTED REALITY LLC"
              className="footer-parent-logo"
              width={91}
              height={30}
            />
            <span>An NVESTED REALITY LLC product · © 2026 NVESTED REALITY LLC. All rights reserved.</span>
          </div>
          <span>
            Support: <a href="mailto:admin@Nvestedreality.com">admin@Nvestedreality.com</a>
          </span>
        </footer>
      </main>
    </>
  );
}
