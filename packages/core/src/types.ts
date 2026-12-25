export type AppSurface = "b2c" | "b2b" | "storycast";

export type AnimationStyle = "3d_animated" | "2d_storybook";

export type NicheId =
  | "pet_cinema"
  | "lookbook_studio"
  | "kids_story"
  | "couples_keepsake"
  | "rpg_cosplay"
  | "family_story";

export type ProviderMode = "mock" | "fal" | "fal_magi2" | "higgsfield" | "simpligen" | "gemini";

export type CameraVector =
  | "symmetrical_dolly_in"
  | "runway_tracking_low"
  | "golden_hour_parallax"
  | "handheld_vhs_pan"
  | "storybook_crane_arc"
  | "tavern_orbit_push"
  | "crosswalk_tracking_walk"
  | "studio_strobe_3angle"
  | "macro_texture_pan"
  | "hook_matrix_3x";

export interface SourcePhotoInput {
  filename: string;
  mimeType: string;
  /** Optional base64 data URI or local file path; mock mode works even with metadata-only uploads */
  dataUrl?: string;
  role: "primary_subject" | "secondary_subject" | "garment_flatlay" | "brand_model" | "prop_or_toy";
}

export interface SubjectCard {
  id: string;
  surface: AppSurface;
  niche: NicheId;
  workspaceId: string;
  name: string;
  /** Locked visual traits carried across all scenes (e.g. coat markings, garment cut, dual-face traits) */
  identityLock: string;
  secondaryLock?: string;
  brandTalentName?: string;
  skuCode?: string;
  photos: Array<{
    id: string;
    filename: string;
    role: SourcePhotoInput["role"];
    storedPath: string;
    normalizedOk: boolean;
  }>;
  /** ONE CREW 16:9 Movie-Ref Character Sheet (neutral mid-grey seamless turnaround + close-up) */
  characterSheetPath?: string;
  characterSheetUrl?: string;
  characterSheetStyle?: AnimationStyle;
  createdAt: string;
}

export interface TemplatePack {
  id: string;
  surface: AppSurface;
  niche: NicheId;
  title: string;
  tagline: string;
  priceDisplay: string;
  priceCents: number;
  billingType: "pack" | "subscription";
  aspectRatio: "9:16" | "4:5" | "16:9";
  stillCount: number;
  maxApprovedStills: number;
  targetDurationSec: number;
  cameraVector: CameraVector;
  lightingRig: string;
  lensSpec: string;
  colorGradeFilter: string;
  audioProfile: "cinematic_pizzicato" | "runway_bass" | "coastal_warm" | "vhs_lo_fi" | "bedtime_lullaby" | "tavern_epic" | "ad_beat_ducked";
  textSafeOverlayZone: boolean;
  isHookMatrix?: boolean;
  accentHex: string;
  promptTemplate: string;
  negativeLocks: string[];
}

export interface CandidateStill {
  id: string;
  index: number;
  angleLabel: string;
  promptUsed: string;
  filePath: string;
  publicUrl: string;
  approved: boolean;
  watermarked: boolean;
}

export interface MotionClip {
  id: string;
  stillId: string;
  hookLabel: string;
  cameraVector: CameraVector;
  durationSec: number;
  provider: ProviderMode;
  filePath: string;
  publicUrl: string;
}

export interface AssemblyOutput {
  id: string;
  filePath: string;
  publicUrl: string;
  durationSec: number;
  resolution: string;
  watermarked: boolean;
  audioMixed: boolean;
  hookVariants?: Array<{
    hookLabel: string;
    filePath: string;
    publicUrl: string;
  }>;
  assembledAt: string;
}

export type ShootStatus =
  | "created"
  | "keyframes_ready"
  | "stills_approved"
  | "rendering_motion"
  | "motion_ready"
  | "assembled"
  | "failed";

export interface PendingMotionJob {
  index: number;
  stillId: string;
  hookLabel: string;
  durationSec: number;
  providerJobId: string;
  status: string;
  resultPath?: string;
  error?: string;
}

export interface AudioTrackOption {
  id: string;
  filename: string;
  label: string;
  publicUrl: string;
}

export interface ShootJob {
  id: string;
  surface: AppSurface;
  workspaceId: string;
  subjectCardId: string;
  templateId: string;
  tier: "free_teaser" | "paid_pack" | "starter" | "growth" | "agency";
  planId?: string;
  targetRuntimeSec?: number;
  childName?: string;
  dedication?: string;
  giftFromRelation?: string;
  giftFromName?: string;
  giftNote?: string;
  customerEmail?: string;
  status: ShootStatus;
  provider: ProviderMode;
  aspectRatio?: "9:16" | "16:9" | "4:5";
  animationStyle?: AnimationStyle;
  audioTrack?: string;
  candidateStills: CandidateStill[];
  approvedStillIds: string[];
  pendingMotionJobs?: PendingMotionJob[];
  motionClips: MotionClip[];
  assembly?: AssemblyOutput;
  estimatedCogsUsd: number;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PricingTier {
  id: string;
  surface: AppSurface;
  name: string;
  priceLabel: string;
  priceCents: number;
  interval: "one_time" | "month" | "year";
  badge?: string;
  features: string[];
  stripePriceEnvKey: string;
}

export interface PreviewLead {
  id: string;
  surface: AppSurface;
  email: string;
  familyName: string;
  templateId: string;
  dedication?: string;
  previewJobId: string;
  previewUrl: string;
  convertedOrderId?: string;
  createdAt: string;
}

export interface PaidOrder {
  id: string;
  surface: AppSurface;
  planId: string;
  planName: string;
  amountCents: number;
  maxClips: number;
  storyCredits?: number;
  includesColoringBook?: boolean;
  status: "pending" | "paid" | "consumed";
  mode: "stripe_live" | "local_test";
  sessionId: string;
  createdAt: string;
}

export interface CheckoutSessionResult {
  mode: "stripe_live" | "local_stub";
  planId: string;
  planName: string;
  amountCents: number;
  checkoutUrl: string;
  sessionId: string;
  orderId?: string;
  note: string;
}

export type AnalyticsEventType =
  | "page_view"
  | "look_select"
  | "audio_toggle"
  | "checkout_start"
  | "checkout_complete"
  | "shoot_created"
  | "render_started";

export interface AnalyticsEvent {
  id: string;
  surface: AppSurface;
  event: AnalyticsEventType;
  visitorId: string;
  path: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  meta?: Record<string, string | number>;
  createdAt: string;
}

export interface AnalyticsSummary {
  totalPageViews: number;
  uniqueVisitors: number;
  pageViews24h: number;
  uniqueVisitors24h: number;
  pageViews7d: number;
  uniqueVisitors7d: number;
  funnel: {
    visitors: number;
    lookInteractions: number;
    checkoutStarts: number;
    paidOrders: number;
    shootsCreated: number;
    rendersStarted: number;
  };
  conversionRates: {
    visitorToCheckoutPct: number;
    checkoutToPaidPct: number;
    visitorToPaidPct: number;
  };
  topReferrers: Array<{ source: string; count: number }>;
  topUtmCampaigns: Array<{ campaign: string; count: number }>;
  dailySeries: Array<{
    date: string;
    views: number;
    visitors: number;
    checkouts: number;
  }>;
  recentEvents: AnalyticsEvent[];
}
