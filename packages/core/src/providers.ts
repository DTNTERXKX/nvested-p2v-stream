import fs from "node:fs";
import path from "node:path";
import { generateFalKeyframeStill, uploadLocalImageToFal } from "./fal";
import { applyStillWatermark, generateMockMotionClip, generateMockStillPng } from "./ffmpeg-worker";
import { generateGeminiKeyframeStill } from "./gemini";
import { resolveTemplatePlateAssets } from "./plates";
import { AnimationStyle, ProviderMode, SubjectCard, TemplatePack } from "./types";

export function resolveProviderMode(): ProviderMode {
  const raw = (process.env.P2V_PROVIDER || "mock").toLowerCase().trim();
  if (raw === "fal" || raw === "simpligen") {
    return raw;
  }
  return "mock";
}

export interface StillRenderRequest {
  jobId: string;
  subject: SubjectCard;
  template: TemplatePack;
  outDir: string;
  publicUrlBase: string;
  watermarked: boolean;
  providerOverride?: ProviderMode;
  aspectRatioOverride?: "9:16" | "16:9" | "4:5";
  animationStyle?: AnimationStyle;
  stillCountOverride?: number;
}

export interface MotionRenderRequest {
  jobId: string;
  stillId: string;
  stillPath: string;
  hookLabel: string;
  durationSec: number;
  template: TemplatePack;
  outDir: string;
  publicUrlBase: string;
  index: number;
  aspectRatioOverride?: "9:16" | "16:9" | "4:5";
}

const ANGLE_LABELS_B2C = [
  "Hero Centered Portrait",
  "Three-Quarter Close-Up",
  "Wide Establishing Frame",
  "Low-Angle Cinema Shot",
  "Over-Shoulder Detail",
  "Final Poster Frame"
];

const ANGLE_LABELS_B2B = [
  "Front Full-Length Lookbook",
  "Three-Quarter Motion Stride",
  "Upper-Third Safe-Zone Hook",
  "Macro Fabric & Stitch Proof",
  "Side Profile Drape",
  "Back Cut & Silhouette"
];

const ANGLE_LABELS_STORY = [
  "Opening Storybook Arrival",
  "Hero Wonder Close-Up",
  "Wide Magical World Beat",
  "Playful Action Moment",
  "Cozy Heartwarming Beat",
  "Happily-Ever-After Finale"
];

export async function renderCandidateStills(req: StillRenderRequest) {
  const provider = req.providerOverride || resolveProviderMode();
  fs.mkdirSync(req.outDir, { recursive: true });
  const angleLabels =
    req.template.surface === "storycast"
      ? ANGLE_LABELS_STORY
      : req.template.surface === "b2b"
        ? ANGLE_LABELS_B2B
        : ANGLE_LABELS_B2C;
  const effectiveAspect = req.aspectRatioOverride || req.template.aspectRatio;
  const styleDirective =
    req.animationStyle === "2d_storybook"
      ? "Render in a viral hand-painted 2D animated feature storybook style (Studio Ghibli / classic Disney watercolor and gouache warmth, clean expressive linework, rich painterly lighting)."
      : req.animationStyle === "3d_animated"
        ? "Render in a viral theatrical 3D animated feature film style (Pixar / DreamWorks tactile fabrics, subsurface skin warmth, expressive big-screen animated eyes, rich volumetric lighting)."
        : "";

  const subjectSummary = [
    req.subject.name,
    req.subject.identityLock,
    req.subject.secondaryLock ? `paired with ${req.subject.secondaryLock}` : "",
    req.subject.brandTalentName ? `worn by locked model ${req.subject.brandTalentName}` : ""
  ]
    .filter(Boolean)
    .join(" — ");

  // ONE CREW Reference Stack:
  // 1) Locked ONE CREW Movie-Ref Character Sheet (if generated on the Subject Card), else raw uploaded photos
  // 2) Premade Studio Location Plate + Prop Sheet from assets/plates/<templateId>/
  // 3) Scene 1 Hero Anchor (for Scenes 2..N)
  const rawRefs = req.subject.photos
    .map((p) => p.storedPath)
    .filter((p) => p && fs.existsSync(p));
  const hasCharSheet = Boolean(req.subject.characterSheetPath && fs.existsSync(req.subject.characterSheetPath));
  const primarySubjectRefs = hasCharSheet
    ? [req.subject.characterSheetPath!, ...rawRefs.slice(0, 1)]
    : rawRefs.slice(0, 2);

  const plateAssets = resolveTemplatePlateAssets(req.template.id);
  const premadePlateRefs = [...plateAssets.plates.slice(0, 1), ...plateAssets.props.slice(0, 1)];
  const existingRefs = [...primarySubjectRefs, ...premadePlateRefs].slice(0, 4);

  let falRefUrls: string[] = [];
  if (provider === "fal") {
    falRefUrls = await Promise.all(existingRefs.map((p) => uploadLocalImageToFal(p)));
  }

  const targetStillCount =
    req.stillCountOverride && req.stillCountOverride > 0
      ? Math.min(req.stillCountOverride, req.template.stillCount)
      : req.template.stillCount;
  const indices = Array.from({ length: targetStillCount }, (_, i) => i);

  const buildStill = async (
    i: number,
    heroAnchor?: { localPath: string; falUrl?: string }
  ) => {
    const angleLabel = angleLabels[i % angleLabels.length];
    const sheetLock = hasCharSheet
      ? "CHARACTER SHEET LOCK: Place the exact characters, faces, hair, proportions, and clothing from the attached 16:9 ONE CREW Movie-Ref Character Sheet into the scene. "
      : "";
    const plateLock = plateAssets.hasPremadeAssets
      ? "LOCATION PLATE LOCK: Stage the characters naturally inside the exact environment, props, architecture, and lighting of the attached empty Location Plate (do not invent a different room or backdrop). "
      : "";
    const continuityPrefix = heroAnchor
      ? "CONTINUITY LOCK: Preserve the exact animated character likenesses, clothing, co-stars/props, color palette, and art style from the attached hero storyboard frame while staging this new angle/beat. "
      : "";
    const promptUsed = `${sheetLock}${plateLock}${continuityPrefix}${styleDirective ? `${styleDirective} ` : ""}${req.template.promptTemplate.replace("{subject}", subjectSummary)} Story Beat: ${angleLabel}. Lighting: ${req.template.lightingRig}. Lens: ${req.template.lensSpec}. Avoid: ${req.template.negativeLocks.join(", ")}.`;
    const fileName = `${req.jobId}_still_${i + 1}.png`;
    const filePath = path.join(req.outDir, fileName);

    if (provider === "gemini") {
      const refPaths = heroAnchor
        ? [heroAnchor.localPath, ...primarySubjectRefs.slice(0, 1), ...premadePlateRefs.slice(0, 1), ...rawRefs.slice(0, 1)].slice(0, 4)
        : existingRefs;

      await generateGeminiKeyframeStill({
        prompt: promptUsed,
        referenceImagePaths: refPaths,
        aspectRatio: effectiveAspect,
        outputPath: filePath
      });
      if (req.watermarked) {
        await applyStillWatermark(filePath);
      }
    } else if (provider === "fal") {
      const refUrls = heroAnchor?.falUrl
        ? [heroAnchor.falUrl, ...falRefUrls].slice(0, 4)
        : falRefUrls;

      await generateFalKeyframeStill({
        prompt: promptUsed,
        referenceImageUrls: refUrls,
        aspectRatio: effectiveAspect,
        outputPath: filePath
      });
      if (req.watermarked) {
        await applyStillWatermark(filePath);
      }
    } else {
      const allRefs = req.subject.photos
        .map((p) => p.storedPath)
        .filter((p) => p && fs.existsSync(p));
      const sourceImagePath =
        allRefs.length > 0 ? allRefs[i % allRefs.length] : undefined;

      await generateMockStillPng({
        outputPath: filePath,
        accentHex: req.template.accentHex,
        title: req.template.title,
        angleLabel,
        subjectName: req.subject.name,
        watermarked: req.watermarked,
        index: i,
        sourceImagePath,
        colorGradeFilter: req.template.colorGradeFilter,
        aspectRatio: effectiveAspect
      });
    }

    return {
      id: `still_${req.jobId}_${i + 1}`,
      index: i,
      angleLabel,
      promptUsed,
      filePath,
      publicUrl: `${req.publicUrlBase}/${fileName}`,
      approved: false,
      watermarked: req.watermarked
    };
  };

  // Hero-Frame Anchoring for cloud still engines (Gemini / fal):
  // 1) Generate Scene 1 first from raw uploads to lock outfits, faces, and world art.
  // 2) Pass Scene 1 + raw uploads into Scenes 2..N in parallel for tight scene-to-scene consistency.
  let stills: Array<Awaited<ReturnType<typeof buildStill>>> = [];
  if (provider === "fal" || provider === "gemini") {
    const heroStill = await buildStill(0);
    const heroFalUrl =
      provider === "fal" ? await uploadLocalImageToFal(heroStill.filePath) : undefined;
    const rest = await Promise.all(
      indices.slice(1).map((i) => buildStill(i, { localPath: heroStill.filePath, falUrl: heroFalUrl }))
    );
    stills = [heroStill, ...rest];
  } else {
    stills = await indices.reduce<Promise<Array<Awaited<ReturnType<typeof buildStill>>>>>(
      async (accPromise, i) => {
        const acc = await accPromise;
        acc.push(await buildStill(i));
        return acc;
      },
      Promise.resolve([])
    );
  }

  return { provider, stills };
}

export async function renderMotionClipFromStill(req: MotionRenderRequest) {
  const provider = resolveProviderMode();
  fs.mkdirSync(req.outDir, { recursive: true });
  const fileName = `${req.jobId}_clip_${req.index + 1}.mp4`;
  const filePath = path.join(req.outDir, fileName);

  if (provider === "fal") {
    if (!process.env.FAL_KEY) {
      throw new Error("P2V_PROVIDER=fal requires FAL_KEY in environment.");
    }
    throw new Error(
      "Live fal.ai video dispatch requires uploading the approved still to S3/R2 first (set S3_BUCKET + S3_PUBLIC_BASE_URL) and Brien's spend approval."
    );
  }

  if (provider === "simpligen") {
    const baseUrl = process.env.SIMPLIGEN_BASE_URL || "http://127.0.0.1:8000";
    throw new Error(
      `SimpliGen I2V adapter configured for ${baseUrl}; verify SimpliGen engine is running and enable live dispatch in LOCKS.md before submitting.`
    );
  }

  await generateMockMotionClip({
    stillPath: req.stillPath,
    outputPath: filePath,
    durationSec: req.durationSec,
    hookLabel: req.hookLabel,
    aspectRatio: req.aspectRatioOverride || req.template.aspectRatio
  });

  return {
    id: `clip_${req.jobId}_${req.index + 1}`,
    stillId: req.stillId,
    hookLabel: req.hookLabel,
    cameraVector: req.template.cameraVector,
    durationSec: req.durationSec,
    provider,
    filePath,
    publicUrl: `${req.publicUrlBase}/${fileName}`
  };
}
