import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { generateFalKeyframeStill, pollFalVideoJob, submitFalVideoI2V, uploadLocalImageToFal } from "./fal";
import { expandStoryCastHybridClips, generateMockStillPng, runZeroNleAssembly } from "./ffmpeg-worker";
import { generateGeminiKeyframeStill } from "./gemini";
import { pollHiggsfieldVideoJob, submitHiggsfieldVideoI2V } from "./higgsfield";
import { renderCandidateStills, renderMotionClipFromStill, resolveProviderMode } from "./providers";
import { getSimpliGenJob, submitSimpliGenI2V } from "./simpligen";
import {
  ensureMediaDir,
  getShootJob,
  getSubjectCard,
  saveShootJob,
  saveSubjectCard
} from "./store";
import { getTemplateById } from "./templates";
import {
  AnimationStyle,
  AppSurface,
  MotionClip,
  NicheId,
  PendingMotionJob,
  ProviderMode,
  ShootJob,
  SourcePhotoInput,
  SubjectCard,
  TemplatePack
} from "./types";

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(4).toString("hex")}`;
}

/**
 * STAGE 1: Ingestion & Subject Card Service
 * Validates source photos, records identity/garment locks, and saves a reusable Subject Card.
 */
export function createSubjectCard(input: {
  surface: AppSurface;
  niche: NicheId;
  workspaceId?: string;
  name: string;
  identityLock: string;
  secondaryLock?: string;
  brandTalentName?: string;
  skuCode?: string;
  photos: SourcePhotoInput[];
}): SubjectCard {
  if (!input.name.trim()) {
    throw new Error("Subject Card requires a name.");
  }
  if (!input.identityLock.trim()) {
    throw new Error("Subject Card requires an identity or garment lock description.");
  }
  if (!Array.isArray(input.photos) || input.photos.length === 0) {
    throw new Error("Upload at least 1 reference photo to create a Subject Card.");
  }

  const id = makeId("subj");
  const cardDir = ensureMediaDir(path.join("subjects", id));

  const storedPhotos = input.photos.slice(0, 5).map((photo, idx) => {
    const safeName = path.basename(photo.filename || `upload_${idx + 1}.png`).replace(/[^a-zA-Z0-9._-]/g, "_");
    const storedPath = path.join(cardDir, safeName);

    if (photo.dataUrl && photo.dataUrl.startsWith("data:")) {
      const commaIdx = photo.dataUrl.indexOf(",");
      if (commaIdx > 0) {
        const base64Body = photo.dataUrl.slice(commaIdx + 1);
        fs.writeFileSync(storedPath, Buffer.from(base64Body, "base64"));
      }
    }

    return {
      id: `${id}_p${idx + 1}`,
      filename: safeName,
      role: photo.role,
      storedPath,
      normalizedOk: true
    };
  });

  const card: SubjectCard = {
    id,
    surface: input.surface,
    niche: input.niche,
    workspaceId: input.workspaceId || (input.surface === "b2b" ? "ws_default_brand" : "ws_consumer"),
    name: input.name.trim(),
    identityLock: input.identityLock.trim(),
    secondaryLock: input.secondaryLock?.trim() || undefined,
    brandTalentName: input.brandTalentName?.trim() || undefined,
    skuCode: input.skuCode?.trim() || undefined,
    photos: storedPhotos,
    createdAt: new Date().toISOString()
  };

  return saveSubjectCard(card);
}

/**
 * STAGE 1B: ONE CREW Standard 16:9 Movie-Ref Character Sheet Generator
 * Follows _OPS/TEMPLATES/SHEET_STANDARD/SHEET_STANDARD.md:
 * One 16:9 reference turnaround on neutral mid-grey seamless with full-length front, 3/4,
 * side views at identical scale + far-right face close-up, locked once and reused across every story.
 */
export async function generateOneCrewCharacterSheet(input: {
  subjectCardId: string;
  animationStyle?: AnimationStyle;
  providerOverride?: ProviderMode;
  mediaUrlPrefix?: string;
}): Promise<SubjectCard> {
  const card = getSubjectCard(input.subjectCardId);
  if (!card) {
    throw new Error(`Subject Card not found: ${input.subjectCardId}`);
  }

  const style = input.animationStyle || "3d_animated";
  const provider = input.providerOverride || "gemini";
  const styleDesc =
    style === "2d_storybook"
      ? "hand-painted 2D animated feature storybook style (warm watercolor & gouache, clean expressive linework)"
      : "theatrical 3D animated feature film style (Pixar / DreamWorks tactile fabrics, subsurface skin warmth, expressive eyes)";

  const subjectDesc = [
    card.name,
    card.identityLock,
    card.secondaryLock ? `plus co-star/sidekick: ${card.secondaryLock}` : ""
  ]
    .filter(Boolean)
    .join(" — ");

  const prompt = [
    `ONE CREW Movie-Ref Character Turnaround Sheet in ${styleDesc}.`,
    `One clean 16:9 studio reference sheet on a flat neutral mid-grey seamless studio backdrop (#808080), even soft studio lighting, zero cast shadows or props.`,
    `Layout from left to right at identical head-to-toe scale: full-length front view, full-length three-quarter view, full-length side profile view, and a sharp head-and-shoulders close-up portrait on the far right.`,
    `Subject(s): ${subjectDesc}. Preserve exact facial likenesses, hairstyles, age proportions, and cozy outfits from the attached reference photo(s).`,
    `No text labels, no watermarks, no grid lines, no extra limbs.`
  ].join(" ");

  const cardDir = ensureMediaDir(path.join("subjects", card.id));
  const sheetFile = `character_sheet_${style}.png`;
  const sheetPath = path.join(cardDir, sheetFile);
  const existingRefs = card.photos
    .map((p) => p.storedPath)
    .filter((p) => p && fs.existsSync(p))
    .slice(0, 4);

  if (provider === "gemini") {
    await generateGeminiKeyframeStill({
      prompt,
      referenceImagePaths: existingRefs,
      aspectRatio: "16:9",
      outputPath: sheetPath
    });
  } else if (provider === "fal") {
    const refUrls = await Promise.all(existingRefs.map((p) => uploadLocalImageToFal(p)));
    await generateFalKeyframeStill({
      prompt,
      referenceImageUrls: refUrls,
      aspectRatio: "16:9",
      outputPath: sheetPath
    });
  } else {
    await generateMockStillPng({
      outputPath: sheetPath,
      accentHex: "#64748b",
      title: "ONE CREW CHARACTER SHEET",
      angleLabel: `${style === "2d_storybook" ? "2D" : "3D"} Turnaround Sheet`,
      subjectName: card.name,
      watermarked: false,
      index: 0,
      sourceImagePath: existingRefs[0],
      aspectRatio: "16:9"
    });
  }

  card.characterSheetPath = sheetPath;
  card.characterSheetUrl = `${input.mediaUrlPrefix || "/api/media"}/subjects/${card.id}/${sheetFile}`;
  card.characterSheetStyle = style;
  return saveSubjectCard(card);
}

/**
 * STAGE 2: Keyframe Studio Service
 * Generates 4–6 candidate stills from a Subject Card + Template Pack.
 * Enforces the Still-First Approval Gate: Stage 3 cannot run until stills are approved.
 */
export async function startKeyframeShoot(input: {
  surface: AppSurface;
  subjectCardId: string;
  templateId: string;
  tier?: ShootJob["tier"];
  planId?: string;
  targetRuntimeSec?: number;
  childName?: string;
  dedication?: string;
  giftFromRelation?: string;
  giftFromName?: string;
  giftNote?: string;
  customerEmail?: string;
  stillCountOverride?: number;
  mediaUrlPrefix?: string;
  providerOverride?: ProviderMode;
  aspectRatio?: "9:16" | "16:9" | "4:5";
  animationStyle?: AnimationStyle;
}): Promise<ShootJob> {
  const subject = getSubjectCard(input.subjectCardId);
  if (!subject) {
    throw new Error(`Subject Card not found: ${input.subjectCardId}`);
  }
  const template = getTemplateById(input.templateId);
  if (!template) {
    throw new Error(`Template Pack not found: ${input.templateId}`);
  }
  if (template.surface !== input.surface) {
    throw new Error(`Template ${template.id} belongs to ${template.surface}, not ${input.surface}.`);
  }

  const jobId = makeId("shoot");
  const tier = input.tier || (input.surface === "b2b" ? "starter" : "free_teaser");
  const watermarked = tier === "free_teaser";
  const outDir = ensureMediaDir(path.join("jobs", jobId));
  const publicUrlBase = `${input.mediaUrlPrefix || "/api/media"}/jobs/${jobId}`;
  const effectiveAspect = input.aspectRatio || template.aspectRatio;

  const { provider, stills } = await renderCandidateStills({
    jobId,
    subject,
    template,
    outDir,
    publicUrlBase,
    watermarked,
    providerOverride: input.providerOverride,
    aspectRatioOverride: effectiveAspect,
    animationStyle: input.animationStyle,
    stillCountOverride: input.stillCountOverride ?? (tier === "free_teaser" ? 1 : undefined)
  });

  // Still-only estimated COGS ($0.04/still on Gemini, $0.15/still on fal Nano Banana Pro, $0 local)
  const perStillCost = provider === "gemini" ? 0.04 : provider === "fal" ? 0.15 : 0;
  const estimatedCogsUsd = Number((stills.length * perStillCost).toFixed(2));
  const now = new Date().toISOString();

  const job: ShootJob = {
    id: jobId,
    surface: input.surface,
    workspaceId: subject.workspaceId,
    subjectCardId: subject.id,
    templateId: template.id,
    tier,
    planId: input.planId,
    targetRuntimeSec: input.targetRuntimeSec,
    childName: input.childName?.trim() || undefined,
    dedication: input.dedication?.trim() || undefined,
    giftFromRelation: input.giftFromRelation?.trim() || undefined,
    giftFromName: input.giftFromName?.trim() || undefined,
    giftNote: input.giftNote?.trim() || undefined,
    customerEmail: input.customerEmail?.trim() || undefined,
    status: "keyframes_ready",
    provider,
    aspectRatio: effectiveAspect,
    animationStyle: input.animationStyle,
    candidateStills: stills,
    approvedStillIds: [],
    motionClips: [],
    estimatedCogsUsd,
    createdAt: now,
    updatedAt: now
  };

  return saveShootJob(job);
}

/**
 * STILL-FIRST APPROVAL GATE
 * Locks the user's chosen 1–3 stills so video inference never wastes credits on bad likenesses.
 */
export function approveShootKeyframes(jobId: string, approvedStillIds: string[]): ShootJob {
  const job = getShootJob(jobId);
  if (!job) {
    throw new Error(`Shoot job not found: ${jobId}`);
  }
  const template = getTemplateById(job.templateId);
  if (!template) {
    throw new Error(`Template not found: ${job.templateId}`);
  }
  const validIds = new Set(job.candidateStills.map((s) => s.id));
  const filtered = approvedStillIds.filter((id) => validIds.has(id));

  if (filtered.length === 0) {
    throw new Error("Select at least 1 candidate still to pass the Still-First Approval Gate.");
  }
  if (filtered.length > template.maxApprovedStills) {
    throw new Error(`Select at most ${template.maxApprovedStills} stills for ${template.title}.`);
  }

  job.approvedStillIds = filtered;
  job.candidateStills = job.candidateStills.map((still) => ({
    ...still,
    approved: filtered.includes(still.id)
  }));
  job.status = "stills_approved";
  job.updatedAt = new Date().toISOString();

  return saveShootJob(job);
}

function buildStoryCastBeatMotion(
  templateId: string,
  shotIndex: number,
  starName: string
): { blocking: string; camera: string; sound: string } {
  const santaBeats = [
    {
      blocking: `${starName} pauses by the frosted window, eyes widening with a soft breath of wonder as golden lantern glow dances across smiling cheeks; fingers gently lift with excitement as slow snowflakes drift outside.`,
      camera: "Intimate 40mm cinema dolly push-in at child's eye level, shallow depth of field with warm bokeh fairy lights.",
      sound: "Soft distant sleigh bells, gentle winter wind against glass, quiet gasp of wonder, warm cozy room tone."
    },
    {
      blocking: `Warm lantern light spills across the snowy porch as ${starName} steps forward with a joyful, natural smile and waves excitedly; winter coat fabric shifts with realistic weight as snow flurries swirl gently in parallax.`,
      camera: "Smooth low-angle 35mm Steadicam glide advancing gently toward the glowing wooden workshop doorway.",
      sound: "Crisp footsteps crunching in fresh snow, heavy wooden door creaking softly, warm cheerful chuckle, soft jingle bells."
    },
    {
      blocking: `Inside the glowing workshop, ${starName} leans in curiously toward the handcrafted wooden toys, head tilting with genuine delight as eyes track a passing toy train; warm golden dust motes drift through sunbeams.`,
      camera: "Fluid 50mm parallax arc orbiting slowly around the workbench, catching tactile wood grain and twinkling garlands.",
      sound: "Tiny wooden train clicking rhythmically, gentle clockwork chimes, delighted soft laugh, cozy workshop ambience."
    },
    {
      blocking: `Heartwarming close-up moment as ${starName} beams up with shining eyes and a natural, unforced grin while golden parchment light illuminates the face; subtle joyful shoulder bounce and natural blink.`,
      camera: "Tender 65mm medium close-up with an imperceptible slow push-in, creamy anamorphic background blur.",
      sound: "Crisp parchment unrolling softly, warm magical shimmer, heartfelt chuckle, gentle crackling fireplace in the background."
    },
    {
      blocking: `Cozy fireside beat: ${starName} and family share warm laughter together by the glowing hearth, lifting steaming cocoa mugs gently as orange firelight flickers naturally across knit sweaters and faces.`,
      camera: "Gentle 35mm handheld cinema sway with warm golden rim light and rich foreground depth.",
      sound: "Crackling oak logs in the stone hearth, ceramic mugs clinking softly, warm family laughter, cozy winter hush."
    },
    {
      blocking: `Magical finale: standing in the snowy courtyard under swirling aurora starlight, ${starName} looks up and waves enthusiastically toward the night sky as soft golden snow drifts past the lens.`,
      camera: "Sweeping theatrical crane rise pulling slightly back to reveal the glowing cottage and starry sky.",
      sound: "Swelling distant sleigh bells fading into the starry night, crisp winter air, joyful cheer, peaceful holiday magic."
    }
  ];

  const snowmanBeats = [
    {
      blocking: `${starName} gently adjusts the striped scarf in the moonlit snow, blinking in wide-eyed amazement as a magical golden shimmer ripples across the friendly snowman and his eyes twinkle to life.`,
      camera: "35mm eye-level cinema dolly push-in with crisp moonlight rim light and drifting snow flurries.",
      sound: "Crisp snow crunch, soft magical wind chime shimmer, delighted gasp, quiet winter night ambience."
    },
    {
      blocking: `The animated snowman tips his hat playfully with weighted snowy motion while ${starName} bursts into a genuine, joyful laugh and claps mittened hands together.`,
      camera: "Playful 40mm smooth tracking arc keeping both faces framed with lively 3D foreground snow depth.",
      sound: "Cheerful muffled laughter, soft snow patting, whimsical winter sparkle, distant evening bells."
    },
    {
      blocking: `${starName} leads the way along a glowing pine trail, glancing back over one shoulder with an excited grin as frosted branches sway gently and lantern light catches falling snow.`,
      camera: "Fluid 35mm Steadicam follow shot gliding along the lantern-lit snowy path.",
      sound: "Rhythmic boots crunching in powder snow, gentle breeze through pine needles, happy giggles."
    },
    {
      blocking: `Pure joy in the snowy clearing: ${starName} spins playfully with outstretched arms as fluffy snow sparkles rise into the silver moonlight, coat and scarf trailing with realistic physics.`,
      camera: "Dynamic 35mm low-angle circular parallax glide capturing floating snowflakes in crisp slow motion.",
      sound: "Playful laughter, soft whoosh of flying snow, magical winter shimmer."
    },
    {
      blocking: `${starName} and family admire the glowing snow castle together, pointing proudly at the warm lantern-lit towers with cozy, beaming smiles under the stars.`,
      camera: "Warm 50mm gentle push-in balancing silver moonlight and amber snow-lantern glow.",
      sound: "Soft awe-filled murmur, gentle winter breeze, warm cozy outdoor stillness."
    },
    {
      blocking: `Heartwarming bedtime farewell from the glowing porch: ${starName} gives one last affectionate wave as the snowman waves back peacefully through softly falling snow.`,
      camera: "Tender 50mm slow pull-back framing the warm golden doorway against the peaceful snowy night.",
      sound: "Soft evening wind, gentle sleigh-bell chime, quiet cozy night ambience."
    }
  ];

  const adventureBeats = [
    {
      blocking: `${starName} steps forward with wide eyes and a natural breath of amazement, taking in the sweeping storybook world as warm light shifts across expressive faces and clothing.`,
      camera: "35mm theatrical establishing dolly push-in with rich foreground parallax and natural filmic depth.",
      sound: "Cinematic atmospheric ambience, soft delighted gasp, gentle magical shimmer."
    },
    {
      blocking: `${starName} turns excitedly and points toward the centerpiece wonder ahead, hair and fabric moving naturally with weighted real-world physics.`,
      camera: "Smooth 40mm tracking glide following the gaze into the glowing storybook environment.",
      sound: "Lively environmental soundscape, joyful soft exclamation, rich spatial room tone."
    },
    {
      blocking: `Energetic story beat: ${starName} leans into the adventure with a fearless grin and natural laugh as particles, mist, or golden light drift smoothly through the air.`,
      camera: "Dynamic 35mm Steadicam arc with shallow cinema focus and motivated key lighting.",
      sound: "Playful motion whooshes, bright natural laughter, immersive ambient sound."
    },
    {
      blocking: `Close-up emotional beat: ${starName} beams with genuine wonder as warm golden light illuminates smiling eyes and cheeks; natural blink and subtle joyful posture shift.`,
      camera: "Intimate 65mm portrait push-in with creamy bokeh background.",
      sound: "Soft magical chime, warm breath and happy chuckle, tender atmospheric hum."
    },
    {
      blocking: `Heartwarming family togetherness beat: ${starName} and loved ones share a joyful laugh side-by-side with natural head turns and affectionate expressions.`,
      camera: "Warm 45mm gentle cinema sway with golden rim lighting.",
      sound: "Warm family laughter, cozy ambient texture, gentle acoustic warmth."
    },
    {
      blocking: `Sweeping keepsake finale: ${starName} waves warmly toward camera under glowing twilight skies as magical light particles drift across the frame.`,
      camera: "Graceful theatrical crane rise pulling gently back into a timeless storybook vista.",
      sound: "Peaceful cinematic wind, delicate closing sparkle chime, warm lingering room tone."
    }
  ];

  const bank =
    templateId === "story-visit-santa"
      ? santaBeats
      : templateId === "story-snowman-adventure"
        ? snowmanBeats
        : adventureBeats;

  return bank[shotIndex % bank.length];
}

function buildH3MotionPrompt(
  subject: SubjectCard,
  template: TemplatePack,
  angleLabel: string,
  shotIndex = 0,
  childName?: string
): string {
  if (template.surface === "storycast") {
    const starName = childName?.trim() || subject.name;
    const beat = buildStoryCastBeatMotion(template.id, shotIndex, starName);
    return [
      `SCENE: ${template.title} — ${angleLabel}.`,
      `ACTION: ${beat.blocking}`,
      `CAMERA: ${beat.camera}`,
      `LIGHTING: ${template.lightingRig}.`,
      `AUDIO: ${beat.sound}`,
      `IDENTITY & CONTINUITY LOCK: Preserve exact facial likeness, hair, clothing, and proportions of ${subject.name} (${subject.identityLock}). Hand-crafted animated cinema look, weighted natural motion, one continuous unbroken shot, no cuts, no morphing, ${template.negativeLocks.join(", ")}.`
    ].join(" ");
  }

  const vectorMotion: Record<TemplatePack["cameraVector"], string> = {
    symmetrical_dolly_in:
      "Slow, dead-center cinema dolly push-in; subject blinks naturally, subtle ear twitch and calm breathing, background dust motes drift gently.",
    runway_tracking_low:
      "Low-angle forward tracking glide; subject strides calmly toward camera along the glossy catwalk as soft camera flashes pop in the background.",
    golden_hour_parallax:
      "Smooth slow-motion parallax arc; both partners turn slightly toward each other with natural smiles, gentle breeze catches hair and linen.",
    handheld_vhs_pan:
      "Warm handheld 1990s camcorder sway; candid laugh and slight shoulder shift under soft marquee lights.",
    storybook_crane_arc:
      "Theatrical animated cinema crane arc push-in; characters break into joyful expressive smiles, eyes widen with genuine wonder, playful hand wave and warm natural body sway while magical snow flurries and golden light particles drift in 3D parallax.",
    tavern_orbit_push:
      "Slow cinematic push-in; hearth embers drift upward, candle flames flicker across armor and leather.",
    crosswalk_tracking_walk:
      "Smooth 50mm gimbal tracking walk; model takes two natural confident strides forward with realistic heavyweight fabric drape and subtle city daylight parallax.",
    studio_strobe_3angle:
      "Crisp editorial weight shift and subtle shoulder turn on seamless studio backdrop; clean garment folds settle naturally.",
    macro_texture_pan:
      "Slow precision macro slider pan across stitching, knit weave, and brushed metal hardware under raking light.",
    hook_matrix_3x:
      "Scroll-stopping commercial motion beat; natural confident posture shift and crisp fabric movement with clean upper-third framing."
  };

  return [
    `SET: ${template.title} (${angleLabel}).`,
    `LIGHT: ${template.lightingRig}.`,
    `TAKE: ${vectorMotion[template.cameraVector]}`,
    `PRESERVE: Exact subject identity and proportions of ${subject.name} (${subject.identityLock}). One continuous shot, no camera cut, no morphing, ${template.negativeLocks.join(", ")}.`
  ].join(" ");
}

/**
 * STAGES 3 & 4: Directed Motion Router + Zero-NLE FFmpeg Post-Assembly Worker
 * Rejects any job that has not passed the Still-First Approval Gate.
 * - In "mock" mode: renders instant FFmpeg zoompan clips + real studio music bed assembly.
 * - In "simpligen" mode: submits real local MiniMax H3 I2V jobs ($0) and returns immediately with status "rendering_motion".
 */
export async function renderAndAssembleShoot(
  jobId: string,
  mediaUrlPrefix = "/api/media",
  providerOverride?: ProviderMode,
  audioTrack?: string
): Promise<ShootJob> {
  const job = getShootJob(jobId);
  if (!job) {
    throw new Error(`Shoot job not found: ${jobId}`);
  }
  if (job.approvedStillIds.length === 0) {
    throw new Error("Blocked by Still-First Approval Gate: approve 1–3 stills before rendering video.");
  }
  const template = getTemplateById(job.templateId);
  if (!template) {
    throw new Error(`Template not found: ${job.templateId}`);
  }
  const subject = getSubjectCard(job.subjectCardId);
  if (!subject) {
    throw new Error(`Subject Card not found: ${job.subjectCardId}`);
  }

  const activeProvider = providerOverride || resolveProviderMode();
  if (audioTrack) {
    job.audioTrack = audioTrack;
  }
  const outDir = ensureMediaDir(path.join("jobs", job.id));
  const publicUrlBase = `${mediaUrlPrefix}/jobs/${job.id}`;
  const approvedStills = job.candidateStills.filter((s) => job.approvedStillIds.includes(s.id));

  const perClipDuration =
    job.tier === "free_teaser"
      ? 4
      : Math.max(3, Math.round(template.targetDurationSec / approvedStills.length));

  const clipsToRender = job.tier === "free_teaser" ? approvedStills.slice(0, 1) : approvedStills;
  const effectiveAspect = job.aspectRatio || template.aspectRatio;

  if (activeProvider === "simpligen") {
    const pendingJobs: PendingMotionJob[] = [];
    for (let i = 0; i < clipsToRender.length; i += 1) {
      const still = clipsToRender[i];
      const hookLabel = template.isHookMatrix
        ? `Hook ${i + 1} (${still.angleLabel})`
        : `Shot ${i + 1} (${still.angleLabel})`;
      const prompt = buildH3MotionPrompt(subject, template, still.angleLabel, i, job.childName);

      const submitted = await submitSimpliGenI2V({
        imagePath: still.filePath,
        prompt,
        aspectRatio: effectiveAspect,
        durationSeconds: 5,
        resolution: "720p"
      });

      pendingJobs.push({
        index: i,
        stillId: still.id,
        hookLabel,
        durationSec: 5,
        providerJobId: submitted.jobId,
        status: "submitted"
      });
    }

    job.provider = "simpligen";
    job.pendingMotionJobs = pendingJobs;
    job.motionClips = [];
    job.assembly = undefined;
    job.status = "rendering_motion";
    job.estimatedCogsUsd = 0; // Local SimpliGen GPU run = $0 cloud spend
    job.updatedAt = new Date().toISOString();
    return saveShootJob(job);
  }

  if (activeProvider === "higgsfield") {
    const isFreeTeaser = job.tier === "free_teaser";
    const hfRes = isFreeTeaser ? "480p" : "720p";
    const perClipUsd = isFreeTeaser ? 0.25 : 0.5;
    const pendingJobs: PendingMotionJob[] = [];
    for (let i = 0; i < clipsToRender.length; i += 1) {
      const still = clipsToRender[i];
      const hookLabel = template.isHookMatrix
        ? `Hook ${i + 1} (${still.angleLabel})`
        : `Shot ${i + 1} (${still.angleLabel})`;
      const prompt = buildH3MotionPrompt(subject, template, still.angleLabel, i, job.childName);

      const submitted = await submitHiggsfieldVideoI2V({
        stillPath: still.filePath,
        prompt,
        aspectRatio: effectiveAspect,
        durationSec: 5,
        resolution: hfRes
      });

      pendingJobs.push({
        index: i,
        stillId: still.id,
        hookLabel,
        durationSec: 5,
        providerJobId: submitted.requestId,
        status: "queued"
      });
    }

    job.provider = "higgsfield";
    job.pendingMotionJobs = pendingJobs;
    job.motionClips = [];
    job.assembly = undefined;
    job.status = "rendering_motion";
    job.estimatedCogsUsd = Number(
      (job.estimatedCogsUsd + pendingJobs.length * perClipUsd).toFixed(2)
    );
    job.updatedAt = new Date().toISOString();
    return saveShootJob(job);
  }

  if (activeProvider === "fal" || activeProvider === "fal_magi2") {
    const falModel = activeProvider === "fal_magi2" ? "magi2" : "wan25";
    const pendingJobs: PendingMotionJob[] = [];
    for (let i = 0; i < clipsToRender.length; i += 1) {
      const still = clipsToRender[i];
      const hookLabel = template.isHookMatrix
        ? `Hook ${i + 1} (${still.angleLabel})`
        : `Shot ${i + 1} (${still.angleLabel})`;
      const prompt = buildH3MotionPrompt(subject, template, still.angleLabel, i, job.childName);

      const submitted = await submitFalVideoI2V({
        stillPath: still.filePath,
        prompt,
        aspectRatio: effectiveAspect,
        model: falModel
      });

      pendingJobs.push({
        index: i,
        stillId: still.id,
        hookLabel,
        durationSec: 5,
        providerJobId: submitted.requestId,
        status: "queued"
      });
    }

    job.provider = activeProvider;
    job.pendingMotionJobs = pendingJobs;
    job.motionClips = [];
    job.assembly = undefined;
    job.status = "rendering_motion";
    job.estimatedCogsUsd = Number(
      (job.estimatedCogsUsd + pendingJobs.length * 0.5).toFixed(2)
    );
    job.updatedAt = new Date().toISOString();
    return saveShootJob(job);
  }

  const motionClips: MotionClip[] = [];

  for (let i = 0; i < clipsToRender.length; i += 1) {
    const still = clipsToRender[i];
    const hookLabel = template.isHookMatrix
      ? `Hook ${i + 1} (${still.angleLabel})`
      : `Shot ${i + 1} (${still.angleLabel})`;

    const clip = await renderMotionClipFromStill({
      jobId: job.id,
      stillId: still.id,
      stillPath: still.filePath,
      hookLabel,
      durationSec: perClipDuration,
      template,
      outDir,
      publicUrlBase,
      index: i,
      aspectRatioOverride: effectiveAspect
    });
    motionClips.push(clip);
  }

  job.motionClips = motionClips;
  job.pendingMotionJobs = undefined;
  job.provider = activeProvider;
  job.status = "motion_ready";

  // Add video COGS estimate (~$0.25/clip on cloud LTX/H3 class)
  job.estimatedCogsUsd = Number(
    (job.candidateStills.length * 0.045 + motionClips.length * 0.25).toFixed(2)
  );

  // Stage 4: Zero-NLE FFmpeg Post-Assembly with real studio music bed + xfade + storybook titles
  const displayStarName = job.childName
    ? subject.name.toLowerCase().includes(job.childName.toLowerCase())
      ? subject.name
      : `${job.childName} & ${subject.name}`
    : subject.name;

  const clipsForAssembly =
    job.surface === "storycast" && job.tier !== "free_teaser" && (job.targetRuntimeSec || 0) >= 60
      ? await expandStoryCastHybridClips({
          jobId: job.id,
          heroClips: motionClips,
          candidateStillPaths: job.candidateStills.map((s) => s.filePath),
          template,
          outDir,
          publicUrlBase,
          targetRuntimeSec: job.targetRuntimeSec!,
          aspectRatio: effectiveAspect,
          subjectName: displayStarName,
          dedication: job.dedication
        })
      : motionClips;

  const assembly = await runZeroNleAssembly({
    jobId: job.id,
    clips: clipsForAssembly,
    template,
    outDir,
    watermarked: job.tier === "free_teaser",
    publicUrlBase,
    audioTrackFilename: job.audioTrack,
    aspectRatio: effectiveAspect,
    subjectName: displayStarName,
    dedication: job.dedication
  });

  job.assembly = assembly;
  job.status = "assembled";
  job.updatedAt = new Date().toISOString();

  return saveShootJob(job);
}

/**
 * Checks status of pending local SimpliGen I2V jobs once (no sleep loops) and
 * automatically runs Stage 4 Zero-NLE FFmpeg Post-Assembly once all clips finish.
 */
export async function syncMotionAndAssembleShoot(
  jobId: string,
  mediaUrlPrefix = "/api/media"
): Promise<ShootJob> {
  const job = getShootJob(jobId);
  if (!job) {
    throw new Error(`Shoot job not found: ${jobId}`);
  }
  if (!job.pendingMotionJobs || job.pendingMotionJobs.length === 0) {
    return job;
  }
  const template = getTemplateById(job.templateId);
  if (!template) {
    throw new Error(`Template not found: ${job.templateId}`);
  }

  const outDir = ensureMediaDir(path.join("jobs", job.id));
  const updatedPending: PendingMotionJob[] = [];
  for (const item of job.pendingMotionJobs) {
    if (item.status === "completed" && item.resultPath && fs.existsSync(item.resultPath)) {
      updatedPending.push(item);
      continue;
    }
    if (job.provider === "higgsfield") {
      const targetPath = path.join(outDir, `${job.id}_higgsfield_clip_${item.index + 1}.mp4`);
      const remote = await pollHiggsfieldVideoJob({
        requestId: item.providerJobId,
        targetPath
      });
      updatedPending.push({
        ...item,
        status: remote.status,
        resultPath: remote.resultPath || item.resultPath,
        error: remote.error
      });
    } else if (job.provider === "fal" || job.provider === "fal_magi2") {
      const targetPath = path.join(outDir, `${job.id}_${job.provider}_clip_${item.index + 1}.mp4`);
      const remote = await pollFalVideoJob({
        requestId: item.providerJobId,
        targetPath,
        model: job.provider === "fal_magi2" ? "magi2" : "wan25"
      });
      updatedPending.push({
        ...item,
        status: remote.status,
        resultPath: remote.resultPath || item.resultPath,
        error: remote.error
      });
    } else {
      const remote = await getSimpliGenJob(item.providerJobId);
      updatedPending.push({
        ...item,
        status: remote.status,
        resultPath: remote.resultPath || item.resultPath,
        error: remote.error
      });
    }
  }

  job.pendingMotionJobs = updatedPending;
  const anyFailed = updatedPending.find((p) => p.status === "failed" || p.status === "cancelled" || p.status === "canceled");
  if (anyFailed) {
    job.status = "failed";
    job.error = anyFailed.error || `SimpliGen job ${anyFailed.providerJobId} ${anyFailed.status}`;
    job.updatedAt = new Date().toISOString();
    return saveShootJob(job);
  }

  const allCompleted = updatedPending.every((p) => p.status === "completed" && p.resultPath && fs.existsSync(p.resultPath));
  if (!allCompleted) {
    job.status = "rendering_motion";
    job.updatedAt = new Date().toISOString();
    return saveShootJob(job);
  }

  // Copy finished SimpliGen/fal MP4s into the job media folder and run Stage 4 Zero-NLE assembly
  const publicUrlBase = `${mediaUrlPrefix}/jobs/${job.id}`;
  const motionClips: MotionClip[] = [];

  for (const item of updatedPending) {
    const fileName = `${job.id}_${job.provider}_clip_${item.index + 1}.mp4`;
    const localPath = path.join(outDir, fileName);
    if (path.resolve(item.resultPath!) !== path.resolve(localPath)) {
      fs.copyFileSync(item.resultPath!, localPath);
    }
    motionClips.push({
      id: `clip_${job.id}_${item.index + 1}`,
      stillId: item.stillId,
      hookLabel: item.hookLabel,
      cameraVector: template.cameraVector,
      durationSec: item.durationSec,
      provider: job.provider,
      filePath: localPath,
      publicUrl: `${publicUrlBase}/${fileName}`
    });
  }

  job.motionClips = motionClips;
  job.status = "motion_ready";
  const subject = getSubjectCard(job.subjectCardId);
  const displayStarName = job.childName
    ? subject?.name && subject.name.toLowerCase().includes(job.childName.toLowerCase())
      ? subject.name
      : job.childName
    : subject?.name;
  const clipsForAssembly =
    job.surface === "storycast" && job.tier !== "free_teaser" && (job.targetRuntimeSec || 0) >= 60
      ? await expandStoryCastHybridClips({
          jobId: job.id,
          heroClips: motionClips,
          candidateStillPaths: job.candidateStills.map((s) => s.filePath),
          template,
          outDir,
          publicUrlBase,
          targetRuntimeSec: job.targetRuntimeSec!,
          aspectRatio: job.aspectRatio || template.aspectRatio,
          subjectName: displayStarName,
          dedication: job.dedication
        })
      : motionClips;

  job.assembly = await runZeroNleAssembly({
    jobId: job.id,
    clips: clipsForAssembly,
    template,
    outDir,
    watermarked: job.tier === "free_teaser",
    publicUrlBase,
    audioTrackFilename: job.audioTrack,
    aspectRatio: job.aspectRatio || template.aspectRatio,
    subjectName: displayStarName,
    dedication: job.dedication
  });
  job.status = "assembled";
  job.updatedAt = new Date().toISOString();
  return saveShootJob(job);
}
