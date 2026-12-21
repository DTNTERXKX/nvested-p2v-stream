import { AppSurface, PricingTier, TemplatePack } from "./types";

export const TEMPLATE_PACKS: TemplatePack[] = [
  // ================= APP 1: REELCAST (B2C VIRAL CINEMA) =================
  {
    id: "b2c-pet-detective",
    surface: "b2c",
    niche: "pet_cinema",
    title: "Grand Budapest Pet Detective",
    tagline: "Symmetrical pastel mystery portraits and a 12-second orchestral trailer.",
    priceDisplay: "$14.99 pack",
    priceCents: 1499,
    billingType: "pack",
    aspectRatio: "9:16",
    stillCount: 6,
    maxApprovedStills: 3,
    targetDurationSec: 12,
    cameraVector: "symmetrical_dolly_in",
    lightingRig: "Soft pastel top-key with warm brass hotel practicals",
    lensSpec: "40mm anamorphic prime, centered composition, gentle foreground framing",
    colorGradeFilter: "eq=contrast=1.06:saturation=1.18:brightness=0.02",
    audioProfile: "cinematic_pizzicato",
    textSafeOverlayZone: false,
    accentHex: "#e07a5f",
    promptTemplate:
      "Symmetrical dead-center cinema frame of {subject}, wearing a tailored miniature trench coat collar in an ornate rose-and-cream grand hotel lobby, vintage brass luggage cart behind, exact coat markings and ear geometry preserved, 35mm film grain.",
    negativeLocks: [
      "no breed drift",
      "no extra limbs or distorted muzzle",
      "no generic neon AI glow",
      "no warped background text"
    ]
  },
  {
    id: "b2c-vogue-pet",
    surface: "b2c",
    niche: "pet_cinema",
    title: "Vogue Runway Pet",
    tagline: "Editorial strobe portraits and a luxury runway walk reel.",
    priceDisplay: "$14.99 pack",
    priceCents: 1499,
    billingType: "pack",
    aspectRatio: "9:16",
    stillCount: 6,
    maxApprovedStills: 3,
    targetDurationSec: 12,
    cameraVector: "runway_tracking_low",
    lightingRig: "Hard fashion flash strobes with crisp glossy runway reflections",
    lensSpec: "50mm low-angle editorial lens, shallow crowd bokeh",
    colorGradeFilter: "eq=contrast=1.14:saturation=1.05:brightness=0.0",
    audioProfile: "runway_bass",
    textSafeOverlayZone: false,
    accentHex: "#d4af37",
    promptTemplate:
      "High-fashion Milan runway editorial shot of {subject} striding calmly toward camera on a black lacquered catwalk, blurred fashion crowd and camera flashes on both sides, exact coat pattern and silhouette locked.",
    negativeLocks: [
      "no cartoon fur",
      "no morphing collar or harness",
      "no deformed paws"
    ]
  },
  {
    id: "b2c-save-the-date",
    surface: "b2c",
    niche: "couples_keepsake",
    title: "Destination Save-the-Date",
    tagline: "Lake Como golden-hour duo portraits and slow-motion invite reel.",
    priceDisplay: "$19.99 pack",
    priceCents: 1999,
    billingType: "pack",
    aspectRatio: "9:16",
    stillCount: 6,
    maxApprovedStills: 3,
    targetDurationSec: 15,
    cameraVector: "golden_hour_parallax",
    lightingRig: "Warm late-afternoon Mediterranean sun with rim glow off the water",
    lensSpec: "85mm portrait prime at f/2.0, natural skin texture, warm lens flare",
    colorGradeFilter: "eq=contrast=1.05:saturation=1.12:brightness=0.03",
    audioProfile: "coastal_warm",
    textSafeOverlayZone: true,
    accentHex: "#c89f7c",
    promptTemplate:
      "Editorial destination couple portrait of {subject} standing together on a limestone terrace overlooking Lake Como at golden hour, classic wooden boat in distant water, both faces locked cleanly to reference.",
    negativeLocks: [
      "no face blending between partners",
      "no plastic smoothed skin",
      "no extra fingers"
    ]
  },
  {
    id: "b2c-vhs-date",
    surface: "b2c",
    niche: "couples_keepsake",
    title: "90s VHS Camcorder Date",
    tagline: "Nostalgic 1994 date-night stills and handheld camcorder montage.",
    priceDisplay: "$15.99 pack",
    priceCents: 1599,
    billingType: "pack",
    aspectRatio: "9:16",
    stillCount: 4,
    maxApprovedStills: 3,
    targetDurationSec: 12,
    cameraVector: "handheld_vhs_pan",
    lightingRig: "Direct on-camera warm tungsten flash with diner neon spill",
    lensSpec: "28mm camcorder zoom lens, subtle VHS halation and grain",
    colorGradeFilter: "eq=contrast=1.08:saturation=0.92:brightness=0.01",
    audioProfile: "vhs_lo_fi",
    textSafeOverlayZone: false,
    accentHex: "#ff6b6b",
    promptTemplate:
      "Candid 1990s handheld camcorder frame of {subject} laughing together outside a rain-slicked retro cinema marquee at night, authentic vintage film color, both faces preserved accurately.",
    negativeLocks: [
      "no modern smartphone visible",
      "no face drift",
      "no garbled date-stamp text"
    ]
  },
  {
    id: "b2c-bedtime-toy",
    surface: "b2c",
    niche: "kids_story",
    title: "3D Bedtime Toy Adventure",
    tagline: "Stylized 3D picture-book stills and a gentle bedtime mini-episode.",
    priceDisplay: "$14.99/mo",
    priceCents: 1499,
    billingType: "subscription",
    aspectRatio: "9:16",
    stillCount: 6,
    maxApprovedStills: 3,
    targetDurationSec: 15,
    cameraVector: "storybook_crane_arc",
    lightingRig: "Warm moonlight through bedroom window and soft starlight nightlight",
    lensSpec: "35mm animated cinema camera, painterly depth of field",
    colorGradeFilter: "eq=contrast=1.04:saturation=1.15:brightness=0.02",
    audioProfile: "bedtime_lullaby",
    textSafeOverlayZone: false,
    accentHex: "#6c8ebf",
    promptTemplate:
      "Warm stylized 3D animated storybook frame of {subject} sailing a wooden bed-boat across a calm cloud sea beside their favorite plush companion, tactile wool and felt textures, gentle child-friendly expressions.",
    negativeLocks: [
      "no uncanny photorealism",
      "no scary shadows or harsh strobes",
      "no toy anatomy distortion"
    ]
  },
  {
    id: "b2c-rpg-tavern",
    surface: "b2c",
    niche: "rpg_cosplay",
    title: "Tavern Party Lore Intro",
    tagline: "Dark-fantasy squad poster stills and a 15-second campaign trailer.",
    priceDisplay: "$12.99 pack",
    priceCents: 1299,
    billingType: "pack",
    aspectRatio: "9:16",
    stillCount: 4,
    maxApprovedStills: 3,
    targetDurationSec: 15,
    cameraVector: "tavern_orbit_push",
    lightingRig: "Flickering hearth fire key with cool moonlit doorway rim",
    lensSpec: "35mm anamorphic cinema lens, drifting hearth embers",
    colorGradeFilter: "eq=contrast=1.16:saturation=1.08:brightness=-0.03",
    audioProfile: "tavern_epic",
    textSafeOverlayZone: true,
    accentHex: "#9b5de5",
    promptTemplate:
      "Cinematic dark-fantasy tavern briefing featuring {subject} gathered around a scarred oak table covered in wax-sealed maps and candlelight, costume details and props locked faithfully to reference.",
    negativeLocks: [
      "no modern bedroom background leak",
      "no melting armor or weapons",
      "no identity swap"
    ]
  },

  // ================= APP 2: LOOKBOOK STUDIO (B2B MRR SAAS) =================
  {
    id: "b2b-crosswalk-stride",
    surface: "b2b",
    niche: "lookbook_studio",
    title: "Streetwear Crosswalk Stride",
    tagline: "6-angle urban editorial lookbook + 9:16 tracking walk ad plate.",
    priceDisplay: "Included in Starter+",
    priceCents: 4900,
    billingType: "subscription",
    aspectRatio: "9:16",
    stillCount: 6,
    maxApprovedStills: 3,
    targetDurationSec: 9,
    cameraVector: "crosswalk_tracking_walk",
    lightingRig: "Clean late-afternoon city bounce daylight, crisp fabric highlights",
    lensSpec: "50mm tracking gimbal shot at f/2.8, sharp garment weave and logo",
    colorGradeFilter: "eq=contrast=1.10:saturation=1.06:brightness=0.01",
    audioProfile: "ad_beat_ducked",
    textSafeOverlayZone: true,
    accentHex: "#0ea5e9",
    promptTemplate:
      "Commercial streetwear lookbook frame of {subject} striding confidently across a clean SoHo crosswalk in crisp late-afternoon daylight, exact garment cut, print placement, and fabric drape preserved, top 20% clean sky for ad hook text.",
    negativeLocks: [
      "no distorted brand logo or text",
      "no altered garment neckline or fit",
      "no extra buttons or hallucinated seams"
    ]
  },
  {
    id: "b2b-studio-strobe",
    surface: "b2b",
    niche: "lookbook_studio",
    title: "Studio Strobe Lookbook",
    tagline: "Crisp seamless backdrop shoot with 3-angle flash cut sequence.",
    priceDisplay: "Included in Starter+",
    priceCents: 4900,
    billingType: "subscription",
    aspectRatio: "9:16",
    stillCount: 6,
    maxApprovedStills: 3,
    targetDurationSec: 9,
    cameraVector: "studio_strobe_3angle",
    lightingRig: "Dual studio profoto strobes on neutral light-grey cyclorama",
    lensSpec: "70mm commercial catalog lens, razor-sharp textile fidelity",
    colorGradeFilter: "eq=contrast=1.12:saturation=1.02:brightness=0.02",
    audioProfile: "ad_beat_ducked",
    textSafeOverlayZone: true,
    accentHex: "#10b981",
    promptTemplate:
      "High-converting e-commerce studio lookbook shot of {subject} on a clean neutral cyclorama backdrop, crisp editorial flash lighting, exact SKU colorway and proportions preserved, clean top and bottom safe zones.",
    negativeLocks: [
      "no color shift on fabric",
      "no warped pockets or zippers",
      "no cluttered props"
    ]
  },
  {
    id: "b2b-macro-texture",
    surface: "b2b",
    niche: "lookbook_studio",
    title: "Macro Detail & Texture Pan",
    tagline: "Tactile stitching, hardware, and packaging proof for luxury ads.",
    priceDisplay: "Included in Starter+",
    priceCents: 4900,
    billingType: "subscription",
    aspectRatio: "9:16",
    stillCount: 4,
    maxApprovedStills: 3,
    targetDurationSec: 6,
    cameraVector: "macro_texture_pan",
    lightingRig: "Raking directional softbox to accentuate weave, grain, and metal bevels",
    lensSpec: "100mm macro lens, shallow focal plane gliding across material",
    colorGradeFilter: "eq=contrast=1.14:saturation=1.04:brightness=0.0",
    audioProfile: "ad_beat_ducked",
    textSafeOverlayZone: true,
    accentHex: "#f59e0b",
    promptTemplate:
      "Macro commercial product proof frame showing close-up tactile stitching, hardware, and material grain of {subject}, soft raking studio light, authentic heavy fabric weight and clean commercial framing.",
    negativeLocks: [
      "no blurry smeared textures",
      "no invented branding",
      "no melted metal hardware"
    ]
  },
  {
    id: "b2b-3hook-matrix",
    surface: "b2b",
    niche: "lookbook_studio",
    title: "3-Hook Paid Social Matrix",
    tagline: "Exports 3 distinct 3-second opening motion hooks from one SKU for A/B testing.",
    priceDisplay: "Growth & Agency",
    priceCents: 9900,
    billingType: "subscription",
    aspectRatio: "9:16",
    stillCount: 6,
    maxApprovedStills: 3,
    targetDurationSec: 9,
    cameraVector: "hook_matrix_3x",
    lightingRig: "High-contrast scroll-stopper daylight + studio cutaways",
    lensSpec: "35mm/50mm/100mm mixed commercial ad kit with 9:16 TikTok/Meta safe zones",
    colorGradeFilter: "eq=contrast=1.12:saturation=1.08:brightness=0.01",
    audioProfile: "ad_beat_ducked",
    textSafeOverlayZone: true,
    isHookMatrix: true,
    accentHex: "#8b5cf6",
    promptTemplate:
      "Direct-response paid-social video ad keyframe of {subject} framed for 9:16 Meta and TikTok Reels with unobstructed upper-third hook text zone, crisp garment silhouette, lived-in commercial realism.",
    negativeLocks: [
      "no text baked into frame",
      "no garment distortion",
      "no muddy low-contrast shadows"
    ]
  },

  // ================= APP 3: STORYCAST (FAMILY ANIMATED STORIES · 16:9 / 9:16) =================
  {
    id: "story-visit-santa",
    surface: "storycast",
    niche: "family_story",
    title: "A Visit with Santa",
    tagline: "Christmas flagship: magical North Pole workshop visit beside a glowing fireplace and Santa's sleigh.",
    priceDisplay: "From $14.99",
    priceCents: 1499,
    billingType: "pack",
    aspectRatio: "16:9",
    stillCount: 6,
    maxApprovedStills: 6,
    targetDurationSec: 15,
    cameraVector: "storybook_crane_arc",
    lightingRig: "Warm golden fireplace glow, twinkling Christmas tree fairy lights, soft snow outside frosted windows",
    lensSpec: "35mm animated cinema camera, gentle warm bokeh, rich cozy holiday color",
    colorGradeFilter: "eq=contrast=1.06:saturation=1.18:brightness=0.02",
    audioProfile: "bedtime_lullaby",
    textSafeOverlayZone: false,
    accentHex: "#c93838",
    promptTemplate:
      "Heartwarming Christmas animated story scene of {subject} meeting jolly Santa Claus inside a cozy wooden North Pole workshop filled with glowing lanterns, wrapped presents, and a crackling hearth, joyful expressive faces faithful to the reference family photos.",
    negativeLocks: [
      "no uncanny photorealism",
      "no scary shadows or distorted hands",
      "no extra fingers or warped faces",
      "no baked-in text"
    ]
  },
  {
    id: "story-snowman-adventure",
    surface: "storycast",
    niche: "family_story",
    title: "The Snowman Adventure",
    tagline: "Christmas favorite: your backyard snowman wakes up for a moonlit winter adventure over snowy rooftops.",
    priceDisplay: "From $14.99",
    priceCents: 1499,
    billingType: "pack",
    aspectRatio: "16:9",
    stillCount: 6,
    maxApprovedStills: 6,
    targetDurationSec: 15,
    cameraVector: "storybook_crane_arc",
    lightingRig: "Crisp silver-blue moonlit snow with warm amber house window lights and glowing scarf magic",
    lensSpec: "35mm sweeping family-animation lens, drifting snow flurries, sparkling frost",
    colorGradeFilter: "eq=contrast=1.05:saturation=1.14:brightness=0.03",
    audioProfile: "cinematic_pizzicato",
    textSafeOverlayZone: false,
    accentHex: "#3b82f6",
    promptTemplate:
      "Magical winter holiday animated story frame of {subject} bundled in cozy knit scarves laughing beside a friendly chubby snowman wearing a red striped scarf and carrot nose as snowflakes swirl under a starry moonlit winter sky, joyful likenesses preserved.",
    negativeLocks: [
      "no creepy snowman face",
      "no dark horror mood",
      "no distorted anatomy",
      "no text overlays"
    ]
  },
  {
    id: "story-polar-train",
    surface: "storycast",
    niche: "family_story",
    title: "North Pole Polar Train",
    tagline: "Holiday classic: golden tickets, steaming brass locomotive, and hot cocoa through snowy pine peaks.",
    priceDisplay: "From $14.99",
    priceCents: 1499,
    billingType: "pack",
    aspectRatio: "16:9",
    stillCount: 6,
    maxApprovedStills: 6,
    targetDurationSec: 15,
    cameraVector: "golden_hour_parallax",
    lightingRig: "Warm brass train-car lamps glowing against deep sapphire snowy mountain night",
    lensSpec: "40mm animated feature film lens, soft steam plumes and golden window reflections",
    colorGradeFilter: "eq=contrast=1.08:saturation=1.16:brightness=0.01",
    audioProfile: "cinematic_pizzicato",
    textSafeOverlayZone: false,
    accentHex: "#d97706",
    promptTemplate:
      "Enchanting holiday animated film frame of {subject} waving from the glowing observation deck of a vintage emerald-and-brass steam train chugging through snow-covered evergreen mountains under the northern lights, warm mugs of cocoa, accurate family likenesses.",
    negativeLocks: [
      "no gloomy lighting",
      "no warped train tracks or wheels",
      "no baked-in text"
    ]
  },
  {
    id: "story-dino-explorers",
    surface: "storycast",
    niche: "family_story",
    title: "Dinosaur Valley Explorers",
    tagline: "Viral kids hit: explorer hats, glowing jungle waterfalls, and a friendly baby triceratops sidekick.",
    priceDisplay: "From $14.99",
    priceCents: 1499,
    billingType: "pack",
    aspectRatio: "16:9",
    stillCount: 6,
    maxApprovedStills: 6,
    targetDurationSec: 15,
    cameraVector: "storybook_crane_arc",
    lightingRig: "Sunbeams streaming through lush emerald fern canopy over a sparkling turquoise valley",
    lensSpec: "35mm adventure animation lens, vibrant sunlit foliage and friendly character expressions",
    colorGradeFilter: "eq=contrast=1.06:saturation=1.20:brightness=0.02",
    audioProfile: "cinematic_pizzicato",
    textSafeOverlayZone: false,
    accentHex: "#16a34a",
    promptTemplate:
      "Joyful family adventure animated story frame of {subject} wearing cute khaki explorer vests and binoculars meeting a cheerful friendly baby triceratops beside a sunlit waterfall in a lush prehistoric valley, warm expressive faces faithful to reference photos.",
    negativeLocks: [
      "no scary or aggressive dinosaurs",
      "no dark violence",
      "no distorted limbs"
    ]
  },
  {
    id: "story-space-rocket",
    surface: "storycast",
    niche: "family_story",
    title: "Backyard Space Rocket",
    tagline: "Viral bedtime hit: a homemade rocket blasts off past smiling moons and pastel Saturn rings.",
    priceDisplay: "From $14.99",
    priceCents: 1499,
    billingType: "pack",
    aspectRatio: "16:9",
    stillCount: 6,
    maxApprovedStills: 6,
    targetDurationSec: 15,
    cameraVector: "storybook_crane_arc",
    lightingRig: "Warm cockpit dashboard glow against dreamy indigo-and-lavender stardust nebulae",
    lensSpec: "35mm wide animated cinema lens, floating starlight sparkles",
    colorGradeFilter: "eq=contrast=1.08:saturation=1.18:brightness=0.02",
    audioProfile: "bedtime_lullaby",
    textSafeOverlayZone: false,
    accentHex: "#6366f1",
    promptTemplate:
      "Whimsical animated family story frame of {subject} wearing adorable retro bubble-helmet spacesuits piloting a colorful storybook rocket ship past glowing golden stars and pastel ringed planets, delighted expressions faithful to reference photos.",
    negativeLocks: [
      "no opaque helmet visors hiding faces",
      "no dark sci-fi horror",
      "no garbled text"
    ]
  },
  {
    id: "story-treehouse-kingdom",
    surface: "storycast",
    niche: "family_story",
    title: "Enchanted Treehouse Kingdom",
    tagline: "Magical forest rope bridges, glowing firefly lanterns, and friendly woodland owls.",
    priceDisplay: "From $14.99",
    priceCents: 1499,
    billingType: "pack",
    aspectRatio: "16:9",
    stillCount: 6,
    maxApprovedStills: 6,
    targetDurationSec: 15,
    cameraVector: "golden_hour_parallax",
    lightingRig: "Golden-hour forest sunbeams and warm floating firefly lanterns",
    lensSpec: "35mm fairytale animation lens, painterly mossy bark and glowing lantern bokeh",
    colorGradeFilter: "eq=contrast=1.05:saturation=1.16:brightness=0.02",
    audioProfile: "bedtime_lullaby",
    textSafeOverlayZone: false,
    accentHex: "#0d9488",
    promptTemplate:
      "Fairytale animated story scene of {subject} standing on a twinkling lantern-lit rope bridge leading to a whimsical giant oak treehouse kingdom surrounded by gentle glowing fireflies and a friendly little owl, exact family likenesses preserved.",
    negativeLocks: [
      "no gloomy dark forest",
      "no uncanny faces",
      "no text"
    ]
  },
  {
    id: "story-superhero-cape",
    surface: "storycast",
    niche: "family_story",
    title: "Superhero Cape Day",
    tagline: "Family power-up: bright capes soaring over sunny neighborhood rooftops to rescue a floating balloon.",
    priceDisplay: "From $14.99",
    priceCents: 1499,
    billingType: "pack",
    aspectRatio: "16:9",
    stillCount: 6,
    maxApprovedStills: 6,
    targetDurationSec: 15,
    cameraVector: "runway_tracking_low",
    lightingRig: "Bright sunny morning sky with heroic golden rim light and puffy white clouds",
    lensSpec: "28mm dynamic animated hero lens, joyful flying poses",
    colorGradeFilter: "eq=contrast=1.10:saturation=1.20:brightness=0.02",
    audioProfile: "runway_bass",
    textSafeOverlayZone: false,
    accentHex: "#e11d48",
    promptTemplate:
      "Upbeat animated family superhero story frame of {subject} wearing colorful custom capes and playful star emblems soaring joyfully above sunny pastel neighborhood rooftops and puffy clouds, huge happy grins matching reference faces.",
    negativeLocks: [
      "no masks covering faces",
      "no fighting or weapons",
      "no copyrighted superhero logos"
    ]
  },
  {
    id: "story-ocean-submarine",
    surface: "storycast",
    niche: "family_story",
    title: "Ocean Submarine Discovery",
    tagline: "Yellow bubble-window sub gliding past glowing sea turtles, coral castles, and a gentle baby whale.",
    priceDisplay: "From $14.99",
    priceCents: 1499,
    billingType: "pack",
    aspectRatio: "16:9",
    stillCount: 6,
    maxApprovedStills: 6,
    targetDurationSec: 15,
    cameraVector: "storybook_crane_arc",
    lightingRig: "Sparkling underwater sun rays, warm cabin lights, glowing turquoise coral reefs",
    lensSpec: "35mm animated underwater adventure camera, crystal clear water bubbles",
    colorGradeFilter: "eq=contrast=1.06:saturation=1.18:brightness=0.02",
    audioProfile: "coastal_warm",
    textSafeOverlayZone: false,
    accentHex: "#0284c7",
    promptTemplate:
      "Vibrant underwater animated story frame of {subject} smiling through the wide crystal bubble window of a cheerful yellow submarine cruising beside a friendly baby blue whale and colorful coral reef sea turtles, faithful family likenesses.",
    negativeLocks: [
      "no murky dark ocean",
      "no scary sea monsters",
      "no glass glare hiding faces"
    ]
  }
];

export const PRICING_TIERS: PricingTier[] = [
  // B2C Tiers (Free 5s Preview + Paid Packs)
  {
    id: "b2c-free-preview",
    surface: "b2c",
    name: "Free 5-Sec Preview",
    priceLabel: "$0",
    priceCents: 0,
    interval: "one_time",
    badge: "Try Free",
    features: [
      "1 instant cinema hero still from your photo",
      "1 animated 5-second preview clip with music",
      "Watermarked preview — upgrade anytime for full HD"
    ],
    stripePriceEnvKey: ""
  },
  {
    id: "b2c-mini-drop",
    surface: "b2c",
    name: "Mini Reel Drop",
    priceLabel: "$9.99",
    priceCents: 999,
    interval: "one_time",
    features: [
      "6 HD unwatermarked cinema stills",
      "2 approved motion scenes stitched into a 10s reel",
      "Studio soundtrack & smooth transitions",
      "9:16 Reels or 16:9 Widescreen ready"
    ],
    stripePriceEnvKey: "STRIPE_PRICE_B2C_MINI_999"
  },
  {
    id: "b2c-pack-standard",
    surface: "b2c",
    name: "Director Shoot Pack",
    priceLabel: "$14.99",
    priceCents: 1499,
    interval: "one_time",
    badge: "Most Popular",
    features: [
      "15 HD unwatermarked portraits",
      "3 approved motion clips stitched into 12–15 s reel",
      "Pre-mixed cinema score and foley",
      "Saved Character Card for future drops"
    ],
    stripePriceEnvKey: "STRIPE_PRICE_B2C_PACK_1499"
  },
  {
    id: "b2c-vip-annual",
    surface: "b2c",
    name: "Annual VIP Pass",
    priceLabel: "$39/yr",
    priceCents: 3900,
    interval: "year",
    badge: "Best Value",
    features: [
      "Discounted pack credits all year",
      "Early access to holiday and seasonal drops",
      "Unlimited saved Pet, Couple & Family Cards",
      "$10 off framed movie poster POD prints"
    ],
    stripePriceEnvKey: "STRIPE_PRICE_B2C_VIP_3900"
  },

  // B2B Tiers
  {
    id: "b2b-starter",
    surface: "b2b",
    name: "Starter",
    priceLabel: "$49/mo",
    priceCents: 4900,
    interval: "month",
    features: [
      "1 Brand Workspace",
      "3 locked Brand Talent Cards",
      "15 SKU shoots per month",
      "Full commercial paid-ad rights"
    ],
    stripePriceEnvKey: "STRIPE_PRICE_B2B_STARTER_49"
  },
  {
    id: "b2b-growth",
    surface: "b2b",
    name: "Growth",
    priceLabel: "$99/mo",
    priceCents: 9900,
    interval: "month",
    badge: "Recommended",
    features: [
      "3 Brand Workspaces",
      "Unlimited Brand Talent Cards",
      "40 SKU shoots per month",
      "3-Hook Paid Social Matrix exports + broadcast audio mix"
    ],
    stripePriceEnvKey: "STRIPE_PRICE_B2B_GROWTH_99"
  },
  {
    id: "b2b-agency",
    surface: "b2b",
    name: "Agency",
    priceLabel: "$249/mo",
    priceCents: 24900,
    interval: "month",
    features: [
      "Multi-client workspaces",
      "White-label client review links",
      "Priority render queue",
      "Bulk SKU ingestion & Shopify feed sync"
    ],
    stripePriceEnvKey: "STRIPE_PRICE_B2B_AGENCY_249"
  },

  // CasualMemories Competitive Hybrid Pricing Ladder (Free 5s Preview + Paid Bundles)
  {
    id: "story-free-preview",
    surface: "storycast",
    name: "Free 5-Sec Preview",
    priceLabel: "$0",
    priceCents: 0,
    interval: "one_time",
    badge: "Try Free",
    features: [
      "1 illustrated hero scene starring your family photo",
      "1 animated 5-second preview clip with holiday music",
      "Watermarked preview — no credit card required"
    ],
    stripePriceEnvKey: ""
  },
  {
    id: "story-mini-reel",
    surface: "storycast",
    name: "Holiday Keepsake Trailer (1 Min)",
    priceLabel: "$14.99",
    priceCents: 1499,
    interval: "one_time",
    features: [
      "1-minute hybrid animated movie starring your whole family",
      "3 AI-animated hero scenes + 6 cinematic storybook chapters",
      "16:9 living-room TV & 9:16 family text ready",
      "Orchestral holiday soundtrack + title & closing cards"
    ],
    stripePriceEnvKey: "STRIPE_PRICE_STORY_1499"
  },
  {
    id: "story-christmas-short",
    surface: "storycast",
    name: "3-Min Family Movie",
    priceLabel: "$24.99",
    priceCents: 2499,
    interval: "one_time",
    badge: "Most Popular",
    features: [
      "Full 3-minute hybrid animated movie starring your whole family (kids, parents & pets)",
      "6 AI-animated hero scenes + 12 cinematic storybook chapters",
      "3D Animated Feature or 2D Hand-Painted Storybook style",
      "Opening title card, keepsake end card & saved Family Cast Card"
    ],
    stripePriceEnvKey: "STRIPE_PRICE_STORY_2499"
  },
  {
    id: "story-digital-storybook",
    surface: "storycast",
    name: "5-Min Feature Movie + Storybook PDF",
    priceLabel: "$29.99",
    priceCents: 2999,
    interval: "one_time",
    badge: "Best Value",
    features: [
      "Full 5-minute hybrid animated feature movie starring your whole family",
      "6 AI-animated hero scenes + 18 cinematic storybook chapters",
      "Instant Downloadable Print-Ready Keepsake Storybook PDF",
      "All high-resolution illustrated scenes + orchestral soundtrack"
    ],
    stripePriceEnvKey: "STRIPE_PRICE_STORY_2999"
  },
  {
    id: "story-bedtime-special",
    surface: "storycast",
    name: "5-Min Deluxe + Hardcover Discount",
    priceLabel: "$34.99",
    priceCents: 3499,
    interval: "one_time",
    badge: "Gift Bundle",
    features: [
      "Full 5-minute hybrid animated feature movie + Downloadable Storybook PDF",
      "6 AI-animated hero scenes + 18 cinematic storybook chapters",
      "$10 off 8.5×8.5\" Printed Hardcover Keepsake Book (shipped via Lulu)",
      "All high-resolution illustrations + saved Family Cast Card"
    ],
    stripePriceEnvKey: "STRIPE_PRICE_STORY_3499"
  },
  {
    id: "story-season-pack",
    surface: "storycast",
    name: "3-Story Family Season Pack",
    priceLabel: "$59.99",
    priceCents: 5999,
    interval: "one_time",
    badge: "Best Deal · Save $30",
    features: [
      "3 complete 5-minute narrated whole-family movies (any 3 story worlds)",
      "18 AI-animated hero scenes + 54 storybook chapters total",
      "FREE Printable Coloring & Activity Book PDF included ($7.99 value)",
      "All 3 Downloadable Keepsake Storybook PDFs + $10 off Hardcover Books"
    ],
    stripePriceEnvKey: "STRIPE_PRICE_STORY_5999"
  }
];

export function getTemplatesBySurface(surface: AppSurface): TemplatePack[] {
  return TEMPLATE_PACKS.filter((t) => t.surface === surface);
}

export function getTemplateById(id: string): TemplatePack | undefined {
  return TEMPLATE_PACKS.find((t) => t.id === id);
}

export function getPricingBySurface(surface: AppSurface): PricingTier[] {
  return PRICING_TIERS.filter((p) => p.surface === surface);
}
