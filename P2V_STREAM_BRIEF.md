# P2V Stream · Project Brief
**Entity:** NVESTED REALITY LLC / ONE CREW | **Date:** 2026-12-13 | **Status:** Local MVP monorepo scaffolded (mock + live provider ready)

## Contents

- [1. Overview](#1-overview)
- [2. The two storefronts](#2-the-two-storefronts)
- [3. Shared 4-stage headless backend](#3-shared-4-stage-headless-backend)
- [4. Unit economics and margin protection](#4-unit-economics-and-margin-protection)
- [5. Studio locks and next gates](#5-studio-locks-and-next-gates)

## 1. Overview

This revenue stream splits photo-to-video into two focused products running on one shared pipeline (`packages/core`). Earlier studio experience with CineCrew showed that a generic "all models in one place" dashboard competes directly against subsidized credit platforms. Here, users buy finished creative outcomes: a pet movie trailer or couple Save-the-Date reel on the consumer side, and 9:16 lookbook video ads from flat-lay garment photos on the business side.

Both apps share roughly 85% of their code: subject ingestion, keyframe generation, still-first approval gating, directed motion routing, and local FFmpeg Zero-NLE assembly.

## 2. The two storefronts

### App 1: ReelCast (B2C Viral Cinema)
- **Folder:** `_APPS/p2v-stream/apps/reelcast` (local port `3081`)
- **Audience:** Pet owners, engaged and dating couples, parents buying keepsake bedtime stories, tabletop RPG players and cosplayers.
- **Flow:** Upload 3–5 casual photos → build a persistent Subject Card → pick a Director Pack → approve 2–3 favorite stills → render a 12–15 s vertical reel with music and foley.
- **Launch Director Packs:**
  1. *Grand Budapest Pet Detective* (symmetrical cinema, pizzicato score)
  2. *Vogue Runway Pet* (editorial strobe flash, luxury walk)
  3. *Destination Save-the-Date* (Lake Como golden-hour slow-motion duo)
  4. *90s VHS Camcorder Date* (handheld grain, date-stamp montage)
  5. *3D Bedtime Toy Adventure* (stylized 3D animated child + plushie mini-episode)
  6. *Tavern Party Lore Intro* (dark-fantasy RPG squad poster + 15 s intro)
- **Pricing:** Free viral hook (4 watermarked stills + 1 low-res 4 s teaser), $9.99–$19.99 themed packs, $39/yr VIP pass, $29–$39 POD framed poster / card upsell.

### App 2: Lookbook Studio (B2B Recurring MRR SaaS)
- **Folder:** `_APPS/p2v-stream/apps/lookbook-studio` (local port `3082`)
- **Audience:** Indie streetwear labels, DTC apparel brands, Print-on-Demand sellers, TikTok Shop stores, and paid-social agencies.
- **Flow:** Upload flat-lay garment or product photo → attach a locked Brand Talent Card → pick a Commercial Template → approve 6-angle lookbook stills → export 9:16 video ad plates with text-safe hook zones.
- **Launch Commercial Templates:**
  1. *Streetwear Crosswalk Stride* (urban tracking walk, natural daylight, fabric drape)
  2. *Studio Strobe Lookbook* (crisp seamless backdrop, flash pops, 3-angle cut)
  3. *Macro Detail & Texture Pan* (close-up stitching, hardware, or packaging proof)
  4. *3-Hook Paid Social Matrix* (3 distinct 3-second opening motion hooks from one SKU for Meta/TikTok A/B tests)
- **Pricing:** Starter ($49/mo — 1 brand, 3 Talent Cards, 15 SKU shoots), Growth ($99/mo — 3 brands, unlimited Talent Cards, 40 SKU shoots, 3-Hook Matrix), Agency ($249/mo — multi-client workspaces, white-label review links, bulk ingestion).

## 3. Shared 4-stage headless backend

Located in `_APPS/p2v-stream/packages/core`:

1. **Stage 1 — Ingestion & Subject Card Service (`ingestion.ts`):** Validates uploaded photos, normalizes subject metadata (pet markings, duo faces, child+toy, garment SKU + Brand Talent), and writes a reusable Subject Card to Postgres/PGlite + local/S3 object storage.
2. **Stage 2 — Keyframe Studio Service (`keyframes.ts`):** Merges the Subject Card with the selected Director Pack or Commercial Template (lighting rig, focal length, environment, negative locks) and generates 4–6 candidate stills. Blocks Stage 3 until the user explicitly approves frames.
3. **Stage 3 — Directed Motion Router (`motion.ts`):** Sends only approved keyframes to the configured video provider (`mock`, `fal`, or `simpligen`) with locked camera vectors (`push_in`, `parallax_pan`, `tracking_walk`, `strobe_cut`, `macro_orbit`).
4. **Stage 4 — Zero-NLE Post-Assembly Worker (`ffmpeg-worker.ts`):** Calls local `ffmpeg` to trim heads/tails, normalize to 1080×1920 30 fps H.264, apply template color grade, mix/duck audio beds, burn free-tier watermarks when required, and write the finished MP4.

## 4. Unit economics and margin protection

- **Still-First Gate:** Generating 4–6 candidate stills (~$0.04–$0.09 each on fal/Seedream/Nano Banana) before running 2–3 video clips (~$0.20–$0.84 each on LTX/H3/Kling) keeps raw COGS per B2C pack under ~$2.00 on a $14.99 pack (~80%+ gross margin after Stripe fees).
- **B2B SaaS:** 15 SKU shoots/month on Starter ($49/mo) with still-first gating and cheap/fast motion routing keeps variable inference well inside SaaS margin targets.

## 5. Studio locks and next gates

- **Active today (zero spend):** Full local monorepo, real FFmpeg assembly, PGlite/JSON local persistence, mock image/video generator, Stripe checkout stubs, and end-to-end automated verification.
- **Needs Brien's go later:** Final brand names and domains, Hue 3-option brand identity pass, live `FAL_KEY` / SimpliGen wiring, live Stripe Price IDs, Cloudflare R2 bucket, and Vercel deployment.
