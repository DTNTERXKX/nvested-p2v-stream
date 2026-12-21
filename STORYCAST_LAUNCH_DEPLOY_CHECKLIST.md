# CasualMemories · Christmas 2026 Public Launch & Deploy Checklist

NVESTED REALITY LLC · True PROD Deploy Pack (`Dockerfile.storycast` · Railway · Render · Live Stripe · Lulu Print API)

## Contents

- [1. Stripe Products & Price IDs](#1-stripe-products--price-ids)
- [2. Production Environment Variables (Copy/Paste)](#2-production-environment-variables-copypaste)
- [3. Option A · Deploy on Railway (Fastest — ~5 Minutes)](#3-option-a--deploy-on-railway-fastest--5-minutes)
- [4. Option B · Deploy on Render (Blueprint — `render.yaml`)](#4-option-b--deploy-on-render-blueprint--renderyaml)
- [5. Custom Domain & Email Setup](#5-custom-domain--email-setup)
- [6. Pre-Launch Smoke Test (Run Before Sharing Link)](#6-pre-launch-smoke-test-run-before-sharing-link)

---

## 1. Stripe Products & Price IDs (Already Created in Live & Sandbox)

All 3 one-time StoryCast products and prices are already created in both your **Stripe Live (PROD)** and **Stripe Test (Sandbox)** accounts:

| Bundle Name | Price | Env Variable | Stripe PROD Price ID | Stripe TEST (Sandbox) Price ID |
| --- | --- | --- | --- | --- |
| Holiday Mini-Reel (15s) | $14.99 | `STRIPE_PRICE_STORY_1499` | `price_1Un8rRR3vELFh5zjVcQeNpmu` | `price_1Un8rPBwZPRoW3iBHhCgUvbV` |
| Christmas Short (30s) | $24.99 | `STRIPE_PRICE_STORY_2499` | `price_1Un8rSR3vELFh5zjXUYJeVDj` | `price_1Un8rQBwZPRoW3iBoLeUOOkF` |
| Storybook + Movie Download | $29.99 | `STRIPE_PRICE_STORY_2999` | `price_1Un90gR3vELFh5zjCdtbbOBn` | `price_1Un90eBwZPRoW3iBuuimTcGS` |
| 2-Min Bedtime Special | $34.99 | `STRIPE_PRICE_STORY_3499` | `price_1Un8rTR3vELFh5zjWFEeinUa` | `price_1Un8rQBwZPRoW3iBkeealpdC` |
| Hardcover Keepsake Book (8.5×8.5") | $39.99 | `STRIPE_PRICE_STORY_HARDCOVER_3999` | `price_1Un90hR3vELFh5zj77fY8xfh` | `price_1Un90fBwZPRoW3iBvBt0yOSG` |

**Why Checkout Sessions (instead of static Payment Links):** StoryCast dynamically creates a Stripe-hosted checkout link on every click, attaches the exact `orderId`, verifies `payment_status === "paid"` on return (`/api/checkout/verify`), and also listens on `/api/stripe/webhook` (`checkout.session.completed`) so customers who close the tab mid-redirect still get their paid order unlocked. `REQUIRE_LIVE_STRIPE=true` is enabled by default in `Dockerfile.storycast`.

---

## 2. Production Environment Variables (Copy/Paste)

Paste these into **Railway → Variables** or **Render → Environment** and fill in your real keys (from `C:\Users\booba\Downloads\distro_hub\` and Stripe Live Mode). Never commit real keys to Git.

```text
NODE_ENV=production
P2V_DATA_DIR=/data
REQUIRE_LIVE_STRIPE=true
ADMIN_ACCESS_TOKEN=REPLACE_WITH_LONG_RANDOM_TOKEN
GEMINI_API_KEY=REPLACE_WITH_GEMINI_KEY
HF_KEY=REPLACE_WITH_HIGGSFIELD_KEY_ID_COLON_SECRET
STRIPE_SECRET_KEY=sk_live_REPLACE_ME
STRIPE_WEBHOOK_SECRET=whsec_REPLACE_AFTER_CREATING_WEBHOOK
STRIPE_PRICE_STORY_1499=price_1Un8rRR3vELFh5zjVcQeNpmu
STRIPE_PRICE_STORY_2499=price_1Un8rSR3vELFh5zjXUYJeVDj
STRIPE_PRICE_STORY_2999=price_1Un90gR3vELFh5zjCdtbbOBn
STRIPE_PRICE_STORY_3499=price_1Un8rTR3vELFh5zjWFEeinUa
STRIPE_PRICE_STORY_HARDCOVER_3999=price_1Un90hR3vELFh5zj77fY8xfh
LULU_CONTACT_EMAIL=admin@nvestedreality.com
LULU_USE_SANDBOX=false
LULU_CLIENT_KEY=REPLACE_WITH_LULU_CLIENT_KEY
LULU_CLIENT_SECRET=REPLACE_WITH_LULU_CLIENT_SECRET
```

---

## 3. Option A · Deploy on Railway (Fastest — ~5 Minutes)

`railway.json` is already configured in `_APPS/p2v-stream/` to build `Dockerfile.storycast` and probe `/api/health`.

1. Push `_APPS/p2v-stream` to a private GitHub repo (or deploy directly via Railway CLI from `_APPS/p2v-stream`).
2. In Railway, create a **New Project → Deploy from GitHub Repo** and set the **Root Directory** to the folder containing `Dockerfile.storycast` (or `/` if `_APPS/p2v-stream` is the repo root).
3. Add a **Persistent Volume** mounted at `/data` (20 GB recommended so customer videos and `store.json` survive redeploys).
4. Paste the environment variables from Section 2 into **Variables**.
5. Generate a public domain under **Settings → Networking → Generate Domain** (or attach your custom domain).

Optional Railway CLI deploy from `_APPS/p2v-stream`:

```text
railway login
railway init
railway up
```

---

## 4. Option B · Deploy on Render (Blueprint — `render.yaml`)

`render.yaml` is already configured with `Dockerfile.storycast`, `/api/health`, and a 20 GB persistent disk at `/data`.

1. Push `_APPS/p2v-stream` to a private GitHub repo.
2. In Render, click **New → Blueprint** and select the repo.
3. Render reads `render.yaml` automatically and prompts for the 7 secret environment variables (`GEMINI_API_KEY`, `HF_KEY`, `STRIPE_SECRET_KEY`, the 3 `STRIPE_PRICE_STORY_*` IDs, and `ADMIN_ACCESS_TOKEN`).
4. Click **Apply** — Render builds the container with FFmpeg + DejaVu fonts + all 8 premade location plates + seasonal audio beds baked in.

---

## 5. Custom Domain & Email Setup

1. Point your domain's `CNAME` (for `www`) or `A/ALIAS` record to the Railway or Render target shown in their Domain settings.
2. Confirm HTTPS SSL certificate shows **Active**.
3. Confirm `admin@Nvestedreality.com` receives support mail (linked in the consumer footer).

---

## 6. Pre-Launch Smoke Test (Run Before Sharing Link)

Replace `https://YOUR_DOMAIN` with your live URL and run these 4 checks:

1. **Health Check:** Open `https://YOUR_DOMAIN/api/health` — confirm `{"ok":true,"service":"storycast",...}`.
2. **Internal Admin Telemetry:** Open `https://YOUR_DOMAIN/admin?token=YOUR_ADMIN_ACCESS_TOKEN` — confirm:
   - Image engine shows `Nano Banana 3 (gemini-3-pro-image)` → `READY (env)`
   - Video engine shows `Higgsfield API HappyWan (alibaba/happy-wan/image-to-video)` → `READY (env)`
   - All 8 premade studio plates show `PLATE LOCKED`
   - Opening `/admin` without `?token=...` shows `Internal Ops Restricted`
3. **Consumer Storefront:** Open `https://YOUR_DOMAIN/` on mobile and desktop — confirm snowfall hero, autoplay sizzle video, all 8 theme thumbnails, 2D/3D style previews, 16:9/9:16 format diagrams, and `An NVESTED REALITY LLC product` footer.
4. **One Real Stripe Test Order:** Run a live `$14.99` order (or a 100%-off Stripe promo code created for yourself), confirm redirect back unlocks the upload form, upload a family photo, generate scenes, render, and download the finished MP4.
