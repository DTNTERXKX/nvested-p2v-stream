import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { synthesizeStoryNarrationMp3 } from "./narration";
import { AssemblyOutput, AudioTrackOption, MotionClip, TemplatePack } from "./types";

const execFileAsync = promisify(execFile);

export async function runFfmpeg(args: string[]): Promise<void> {
  try {
    await execFileAsync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...args], {
      windowsHide: true,
      maxBuffer: 10 * 1024 * 1024
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`FFmpeg execution failed: ${msg}`);
  }
}

async function clipHasAudioStream(filePath: string): Promise<boolean> {
  try {
    const { stdout } = await execFileAsync(
      "ffprobe",
      [
        "-v",
        "error",
        "-select_streams",
        "a",
        "-show_entries",
        "stream=codec_type",
        "-of",
        "csv=p=0",
        filePath
      ],
      { windowsHide: true, maxBuffer: 1024 * 1024 }
    );
    return stdout.trim().includes("audio");
  } catch {
    return false;
  }
}

export function escapeDrawtext(input: string): string {
  return input
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\\'")
    .replace(/%/g, "\\%")
    .replace(/\n/g, " ");
}

function getFontFileOption(): string {
  const candidates = [
    "C:/Windows/Fonts/segoeui.ttf",
    "C:/Windows/Fonts/arial.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/System/Library/Fonts/Helvetica.ttc"
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const escaped = candidate.replace(/:/g, "\\:");
      return `fontfile='${escaped}':`;
    }
  }
  return "";
}

/**
 * Generates a real local PNG keyframe in mock mode using FFmpeg lavfi.
 * Zero paid API spend while exercising real image file I/O and UI previews.
 */
export async function generateMockStillPng(params: {
  outputPath: string;
  accentHex: string;
  title: string;
  angleLabel: string;
  subjectName: string;
  watermarked: boolean;
  index: number;
  sourceImagePath?: string;
  colorGradeFilter?: string;
  aspectRatio?: "9:16" | "16:9" | "4:5";
}): Promise<void> {
  fs.mkdirSync(path.dirname(params.outputPath), { recursive: true });
  const fontOpt = getFontFileOption();
  const safeAngle = escapeDrawtext(params.angleLabel.slice(0, 32));
  const isLandscape = params.aspectRatio === "16:9";
  const w = isLandscape ? 1280 : 720;
  const h = isLandscape ? 720 : 1280;

  // If a real uploaded or demo photo exists, grade and crop it into a distinct editorial angle
  if (params.sourceImagePath && fs.existsSync(params.sourceImagePath)) {
    const cropPresets = isLandscape
      ? [
          `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`,
          `scale=1440:810:force_original_aspect_ratio=increase,crop=${w}:${h}:80:45`,
          `scale=1380:776:force_original_aspect_ratio=increase,crop=${w}:${h}:50:28`,
          `scale=1500:844:force_original_aspect_ratio=increase,crop=${w}:${h}:110:62`,
          `scale=1400:788:force_original_aspect_ratio=increase,crop=${w}:${h}:60:34`,
          `scale=1340:754:force_original_aspect_ratio=increase,crop=${w}:${h}:30:17`
        ]
      : [
          `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`,
          `scale=860:1528:force_original_aspect_ratio=increase,crop=${w}:${h}:70:80`,
          `scale=790:1404:force_original_aspect_ratio=increase,crop=${w}:${h}:35:60`,
          `scale=920:1636:force_original_aspect_ratio=increase,crop=${w}:${h}:100:140`,
          `scale=820:1458:force_original_aspect_ratio=increase,crop=${w}:${h}:50:40`,
          `scale=760:1352:force_original_aspect_ratio=increase,crop=${w}:${h}:20:36`
        ];
    const filters = [cropPresets[params.index % cropPresets.length]];
    if (params.colorGradeFilter) {
      filters.push(params.colorGradeFilter);
    }
    filters.push(
      `drawbox=x=0:y=h-76:w=iw:h=76:color=black@0.48:t=fill`,
      `drawtext=${fontOpt}text='${safeAngle}':fontcolor=white@0.92:fontsize=20:x=24:y=h-48`
    );
    if (params.watermarked) {
      filters.push(
        `drawtext=${fontOpt}text='PREVIEW WATERMARK':fontcolor=white@0.45:fontsize=38:x=(w-text_w)/2:y=(h-text_h)/2`
      );
    }

    await runFfmpeg([
      "-i",
      params.sourceImagePath,
      "-vf",
      filters.join(","),
      "-frames:v",
      "1",
      params.outputPath
    ]);
    return;
  }

  const bg = params.accentHex.replace("#", "0x");
  const safeTitle = escapeDrawtext(params.title.slice(0, 34));
  const safeAngleLabel = escapeDrawtext(`ANGLE ${params.index + 1} - ${params.angleLabel}`);
  const safeSubject = escapeDrawtext(params.subjectName.slice(0, 32));

  const filters = [
    `drawbox=x=32:y=32:w=iw-64:h=ih-64:color=white@0.22:t=3`,
    `drawbox=x=0:y=ih-260:w=iw:h=260:color=black@0.58:t=fill`,
    `drawtext=${fontOpt}text='${safeTitle}':fontcolor=white:fontsize=34:x=(w-text_w)/2:y=110`,
    `drawtext=${fontOpt}text='${safeSubject}':fontcolor=white@0.92:fontsize=28:x=(w-text_w)/2:y=h-180`,
    `drawtext=${fontOpt}text='${safeAngleLabel}':fontcolor=white@0.80:fontsize=22:x=(w-text_w)/2:y=h-120`
  ];

  if (params.watermarked) {
    filters.push(
      `drawtext=${fontOpt}text='PREVIEW WATERMARK':fontcolor=white@0.42:fontsize=40:x=(w-text_w)/2:y=(h-text_h)/2`
    );
  }

  await runFfmpeg([
    "-f",
    "lavfi",
    "-i",
    `color=c=${bg}:s=${w}x${h}:d=1`,
    "-vf",
    filters.join(","),
    "-frames:v",
    "1",
    params.outputPath
  ]);
}

export async function applyStillWatermark(
  filePath: string,
  label = "CASUALMEMORIES FREE PREVIEW"
): Promise<void> {
  if (!fs.existsSync(filePath)) return;
  const fontOpt = getFontFileOption();
  const safeLabel = escapeDrawtext(label);
  const tmpPath = `${filePath}.wm.png`;
  const vf = [
    `drawbox=x=0:y=ih-88:w=iw:h=88:color=0x141b2d@0.68:t=fill`,
    `drawtext=${fontOpt}text='${safeLabel}':fontcolor=0xfffbf2@0.92:fontsize=28:x=(w-text_w)/2:y=h-56`,
    `drawtext=${fontOpt}text='PREVIEW':fontcolor=white@0.28:fontsize=64:x=(w-text_w)/2:y=(h-text_h)/2`
  ].join(",");
  await runFfmpeg(["-i", filePath, "-vf", vf, "-frames:v", "1", tmpPath]);
  fs.renameSync(tmpPath, filePath);
}

/**
 * Converts a full-color illustrated still into a crisp black-on-white printable coloring book page ($0 API cost).
 */
export async function generateColoringLineArtPng(
  sourceImagePath: string,
  outputPath: string
): Promise<string | undefined> {
  if (!sourceImagePath || !fs.existsSync(sourceImagePath)) return undefined;
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  await runFfmpeg([
    "-i",
    sourceImagePath,
    "-vf",
    "format=gray,edgedetect=low=0.07:high=0.20,negate,eq=contrast=2.4:brightness=0.14",
    "-frames:v",
    "1",
    outputPath
  ]);
  return fs.existsSync(outputPath) ? outputPath : undefined;
}

const HYBRID_STORY_LINES: Record<string, string[]> = {
  "story-visit-santa": [
    "Snowflakes danced outside as the sleigh bells began to ring.",
    "Through the frosty window glowed the warm lights of the North Pole.",
    "Inside the cozy workshop, every lantern shimmered with holiday magic.",
    "Santa stepped forward with a twinkle in his eye and a joyful laugh.",
    "Wrapped ribbons and wooden toys sparkled beside the crackling hearth.",
    "Together by the fireplace, a Christmas wish came to life forever."
  ],
  "story-snowman-adventure": [
    "By moonlight, the backyard snowman gave a friendly winter wink.",
    "His bright red scarf fluttered as a swirl of silver snow rose up.",
    "Footprints sparkled across the frosty lawn under a starry sky.",
    "Over the rooftops and pine trees, laughter echoed through the night.",
    "Warm amber windows glowed below like lanterns in the snow.",
    "As bedtime arrived, the snowman waved goodnight until tomorrow."
  ]
};

const DEFAULT_HYBRID_LINES = [
  "Once upon a time, a brand-new family adventure began.",
  "Every corner of this magical world shimmered with wonder.",
  "Side by side, the whole family stepped into the heart of the story.",
  "Laughter and courage lit the way through every playful surprise.",
  "Warm golden light wrapped around them in a moment to treasure.",
  "And together, they made a memory that would shine forever."
];

/**
 * Generates a lightweight Ken Burns storybook chapter MP4 from an illustrated still ($0 extra API cost).
 */
export async function generateStorybookChapterClip(params: {
  stillPath: string;
  outputPath: string;
  durationSec: number;
  captionLine: string;
  chapterIndex: number;
  aspectRatio?: "9:16" | "16:9" | "4:5";
  narrationAudioPath?: string;
}): Promise<void> {
  fs.mkdirSync(path.dirname(params.outputPath), { recursive: true });
  const isLandscape = params.aspectRatio === "16:9";
  const outW = isLandscape ? 1280 : 720;
  const outH = isLandscape ? 720 : 1280;
  const frames = Math.max(30, Math.round(params.durationSec * 24));
  const fontOpt = getFontFileOption();
  const safeCaption = escapeDrawtext(params.captionLine.slice(0, 74));
  const zoomExpr =
    params.chapterIndex % 2 === 0
      ? `min(zoom+0.0005,1.08)`
      : `if(eq(on,1),1.08,max(zoom-0.0005,1.0))`;
  const fontSize = isLandscape ? 26 : 22;

  const vf = [
    `scale=${outW}:${outH}:force_original_aspect_ratio=increase`,
    `crop=${outW}:${outH}`,
    `zoompan=z='${zoomExpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${outW}x${outH}:fps=24`,
    `drawbox=x=0:y=h-112:w=iw:h=86:color=0x141b2d@0.66:t=fill`,
    `drawtext=${fontOpt}text='${safeCaption}':fontcolor=0xfffbf2:fontsize=${fontSize}:x=(w-text_w)/2:y=h-80`
  ].join(",");

  const hasNarration = Boolean(params.narrationAudioPath && fs.existsSync(params.narrationAudioPath));
  if (hasNarration) {
    await runFfmpeg([
      "-loop",
      "1",
      "-i",
      params.stillPath,
      "-i",
      params.narrationAudioPath!,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-vf",
      vf,
      "-af",
      "adelay=450|450,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad",
      "-t",
      String(params.durationSec),
      "-r",
      "30",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-ar",
      "48000",
      "-ac",
      "2",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      params.outputPath
    ]);
    return;
  }

  await runFfmpeg([
    "-loop",
    "1",
    "-i",
    params.stillPath,
    "-vf",
    vf,
    "-t",
    String(params.durationSec),
    "-r",
    "30",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    params.outputPath
  ]);
}

/**
 * Expands paid StoryCast movies into full 1-min, 3-min, or 5-min hybrid animated storybook features
 * by interleaving Ken Burns illustrated chapters with spoken storyteller narration and real AI-animated hero clips.
 */
export async function expandStoryCastHybridClips(params: {
  jobId: string;
  heroClips: MotionClip[];
  candidateStillPaths: string[];
  template: TemplatePack;
  outDir: string;
  publicUrlBase: string;
  targetRuntimeSec: number;
  aspectRatio?: "9:16" | "16:9" | "4:5";
  subjectName?: string;
  dedication?: string;
}): Promise<MotionClip[]> {
  const heroTotal = params.heroClips.reduce((acc, c) => acc + c.durationSec, 0);
  const remainingSec = params.targetRuntimeSec - heroTotal;
  if (remainingSec < 12 || params.candidateStillPaths.length === 0) {
    return params.heroClips;
  }

  const chapterDuration = params.targetRuntimeSec >= 240 ? 15 : params.targetRuntimeSec >= 150 ? 12.5 : 7.5;
  const chapterCount = Math.min(
    18,
    Math.max(4, Math.round(remainingSec / chapterDuration))
  );
  const baseLines = [...(HYBRID_STORY_LINES[params.template.id] || DEFAULT_HYBRID_LINES)];
  const cleanName = params.subjectName?.trim();
  const cleanDedication = params.dedication?.trim();
  if (cleanName) {
    baseLines[0] = `Tonight, a magical story begins for ${cleanName}. ${baseLines[0]}`;
  }
  if (cleanDedication) {
    baseLines[baseLines.length - 1] = cleanDedication;
  } else if (cleanName) {
    baseLines[baseLines.length - 1] = `Together, ${cleanName} made a keepsake memory to treasure forever.`;
  }

  // Synthesize spoken storyteller narration for the 6 core story lines (cached & reused across chapters, ~$0.10 total)
  const narrationPaths: Array<string | undefined> = await Promise.all(
    baseLines.map((line, idx) =>
      synthesizeStoryNarrationMp3({
        text: line,
        outputPath: path.join(params.outDir, `${params.jobId}_vo_${idx + 1}.mp3`)
      })
    )
  );

  const chapters: MotionClip[] = [];

  for (let i = 0; i < chapterCount; i += 1) {
    const stillPath = params.candidateStillPaths[i % params.candidateStillPaths.length];
    const fileName = `${params.jobId}_chapter_${i + 1}.mp4`;
    const filePath = path.join(params.outDir, fileName);
    const lineIdx = i === chapterCount - 1 ? baseLines.length - 1 : i % baseLines.length;
    await generateStorybookChapterClip({
      stillPath,
      outputPath: filePath,
      durationSec: chapterDuration,
      captionLine: baseLines[lineIdx],
      chapterIndex: i,
      aspectRatio: params.aspectRatio || params.template.aspectRatio,
      narrationAudioPath: narrationPaths[lineIdx]
    });
    chapters.push({
      id: `chapter_${params.jobId}_${i + 1}`,
      stillId: `chapter_${i + 1}`,
      hookLabel: `Chapter ${i + 1}`,
      cameraVector: params.template.cameraVector,
      durationSec: chapterDuration,
      provider: "mock",
      filePath,
      publicUrl: `${params.publicUrlBase}/${fileName}`
    });
  }

  // Interleave AI hero clips and storybook chapters evenly across the full movie
  const combined: MotionClip[] = [];
  const heroCount = params.heroClips.length;
  const chaptersPerHero = Math.max(1, Math.floor(chapters.length / Math.max(1, heroCount)));
  let cIdx = 0;
  for (let h = 0; h < heroCount; h += 1) {
    combined.push(params.heroClips[h]);
    for (let k = 0; k < chaptersPerHero && cIdx < chapters.length; k += 1) {
      combined.push(chapters[cIdx]);
      cIdx += 1;
    }
  }
  while (cIdx < chapters.length) {
    combined.push(chapters[cIdx]);
    cIdx += 1;
  }
  return combined;
}

/**
 * Generates a real animated MP4 motion clip from an approved still PNG in mock mode.
 * Supports both 16:9 (1920x1080) and 9:16 (1080x1920).
 */
export async function generateMockMotionClip(params: {
  stillPath: string;
  outputPath: string;
  durationSec: number;
  hookLabel: string;
  aspectRatio?: "9:16" | "16:9" | "4:5";
}): Promise<void> {
  fs.mkdirSync(path.dirname(params.outputPath), { recursive: true });
  const frames = Math.max(30, Math.round(params.durationSec * 30));
  const safeHook = escapeDrawtext(params.hookLabel.slice(0, 32));
  const fontOpt = getFontFileOption();
  const isLandscape = params.aspectRatio === "16:9";
  const outW = isLandscape ? 1920 : 1080;
  const outH = isLandscape ? 1080 : 1920;

  await runFfmpeg([
    "-loop",
    "1",
    "-i",
    params.stillPath,
    "-vf",
    `scale=${outW}:${outH}:force_original_aspect_ratio=increase,crop=${outW}:${outH},zoompan=z='min(zoom+0.0018,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${outW}x${outH}:fps=30,drawtext=${fontOpt}text='${safeHook}':fontcolor=white@0.75:fontsize=24:x=48:y=56`,
    "-t",
    String(params.durationSec),
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    params.outputPath
  ]);
}

export function getAudioLibraryDir(): string {
  const candidates = [
    path.resolve(process.cwd(), "assets", "audio"),
    path.resolve(process.cwd(), "../../assets", "audio"),
    path.resolve(__dirname, "../../../assets/audio")
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

export function listAudioTracks(): AudioTrackOption[] {
  const dir = getAudioLibraryDir();
  if (!fs.existsSync(dir)) return [];
  const files = fs
    .readdirSync(dir)
    .filter((f) => /\.(mp3|wav|m4a)$/i.test(f))
    .sort();
  return files.map((filename) => {
    const base = filename.replace(/\.[^.]+$/, "");
    const label = base
      .split(/[_-]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    return {
      id: filename,
      filename,
      label,
      publicUrl: `/api/audio/${encodeURIComponent(filename)}`
    };
  });
}

function resolveStudioMusicBed(
  audioProfile: TemplatePack["audioProfile"],
  preferredFilename?: string,
  templateId?: string
): string | undefined {
  const dir = getAudioLibraryDir();
  if (preferredFilename) {
    const safe = path.basename(preferredFilename);
    const chosen = path.join(dir, safe);
    if (fs.existsSync(chosen)) {
      return chosen;
    }
  }

  // Seasonal & theme-matched smart soundtrack defaults
  const themeMap: Record<string, string> = {
    "story-visit-santa": "christmas_sleigh_bells.mp3",
    "story-snowman-adventure": "snowy_wonder_waltz.mp3",
    "story-polar-train": "christmas_sleigh_bells.mp3",
    "story-dino-explorers": "upbeat_dino_adventure.mp3",
    "story-superhero-cape": "upbeat_dino_adventure.mp3",
    "story-space-rocket": "cosmic_rocket_wonder.mp3",
    "story-ocean-submarine": "cosmic_rocket_wonder.mp3",
    "story-treehouse-kingdom": "holiday_music_box_lullaby.mp3"
  };

  if (templateId && themeMap[templateId]) {
    const mapped = path.join(dir, themeMap[templateId]);
    if (fs.existsSync(mapped)) {
      return mapped;
    }
  }

  const filename =
    audioProfile === "ad_beat_ducked"
      ? "ad_pulse_bed.mp3"
      : audioProfile === "runway_bass" || audioProfile === "tavern_epic"
        ? "editorial_bed.mp3"
        : audioProfile === "bedtime_lullaby"
          ? "holiday_music_box_lullaby.mp3"
          : audioProfile === "coastal_warm"
            ? "golden_hour_warmth.mp3"
            : "cinematic_bed.mp3";

  const candidate = path.join(dir, filename);
  if (fs.existsSync(candidate)) return candidate;
  const fallback = path.join(dir, "cinematic_bed.mp3");
  return fs.existsSync(fallback) ? fallback : undefined;
}

/**
 * Stage 4: Zero-NLE Post-Assembly Worker.
 * Concatenates approved motion clips, applies template color grade, mixes a real studio
 * MP3 music bed (or fallback tone), burns optional free-tier watermark, and outputs
 * ready-to-publish 1080x1920 MP4s.
 */
export async function runZeroNleAssembly(params: {
  jobId: string;
  clips: MotionClip[];
  template: TemplatePack;
  outDir: string;
  watermarked: boolean;
  publicUrlBase: string;
  audioTrackFilename?: string;
  aspectRatio?: "9:16" | "16:9" | "4:5";
  subjectName?: string;
  dedication?: string;
}): Promise<AssemblyOutput> {
  if (params.clips.length === 0) {
    throw new Error("Zero-NLE assembly requires at least one rendered motion clip.");
  }

  fs.mkdirSync(params.outDir, { recursive: true });
  const effectiveAspect = params.aspectRatio || params.template.aspectRatio;
  const isLandscape = effectiveAspect === "16:9";
  const outW = isLandscape ? 1920 : 1080;
  const outH = isLandscape ? 1080 : 1920;
  const resolutionLabel = `${outW}x${outH}`;

  // Normalize every clip to uniform resolution + 30fps yuv420p + 48kHz stereo audio (preserving native HappyWan sound!)
  const normalizedPaths: string[] = [];
  let anyNativeAudio = false;
  for (let i = 0; i < params.clips.length; i += 1) {
    const clip = params.clips[i];
    const normPath = path.join(params.outDir, `${params.jobId}_norm_${i + 1}.mp4`);
    const hasNative = await clipHasAudioStream(clip.filePath);
    if (hasNative) anyNativeAudio = true;

    const vf = `scale=${outW}:${outH}:force_original_aspect_ratio=increase,crop=${outW}:${outH},fps=30,format=yuv420p,${params.template.colorGradeFilter}`;
    if (hasNative) {
      await runFfmpeg([
        "-i",
        clip.filePath,
        "-t",
        String(clip.durationSec),
        "-vf",
        vf,
        "-af",
        "aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        normPath
      ]);
    } else {
      await runFfmpeg([
        "-i",
        clip.filePath,
        "-f",
        "lavfi",
        "-i",
        `anullsrc=channel_layout=stereo:sample_rate=48000`,
        "-t",
        String(clip.durationSec),
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-vf",
        vf,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-b:a",
        "192k",
        "-shortest",
        "-movflags",
        "+faststart",
        normPath
      ]);
    }
    normalizedPaths.push(normPath);
  }

  const xfadeDur = 0.45;
  const rawDurationSec = params.clips.reduce((acc, c) => acc + c.durationSec, 0);
  const totalDurationSec = Number(
    Math.max(3, rawDurationSec - Math.max(0, normalizedPaths.length - 1) * xfadeDur).toFixed(2)
  );
  const finalName = `${params.jobId}_final.mp4`;
  const finalPath = path.join(params.outDir, finalName);

  const fontOpt = getFontFileOption();
  const postVfParts: string[] = [];

  // S-Tier Storybook Opening Title Card + Keepsake End Card for StoryCast
  if (params.template.surface === "storycast") {
    const safeTitle = escapeDrawtext(params.template.title);
    const safeStar = escapeDrawtext(
      params.subjectName ? `Starring ${params.subjectName}` : "A Personalized Family Story"
    );
    const isChristmas = /santa|snowman|polar/i.test(params.template.id);
    const endLine = escapeDrawtext(
      params.dedication?.trim()
        ? params.dedication.trim().slice(0, 72)
        : isChristmas
          ? "Merry Christmas 2026  ·  Made with CasualMemories"
          : "Made with CasualMemories  ·  NVESTED REALITY"
    );
    const titleSize = isLandscape ? 54 : 44;
    const subSize = isLandscape ? 30 : 26;
    const endStart = Math.max(2.6, totalDurationSec - 2.1);

    postVfParts.push(
      `drawbox=x=0:y=h-210:w=iw:h=160:color=0x141b2d@0.64:t=fill:enable='between(t,0.2,2.4)'`,
      `drawtext=${fontOpt}text='${safeTitle}':fontcolor=0xfffbf2:fontsize=${titleSize}:x=(w-text_w)/2:y=h-182:enable='between(t,0.2,2.4)'`,
      `drawtext=${fontOpt}text='${safeStar}':fontcolor=0xf5d08a:fontsize=${subSize}:x=(w-text_w)/2:y=h-110:enable='between(t,0.2,2.4)'`,
      `drawbox=x=0:y=h-120:w=iw:h=84:color=0x141b2d@0.68:t=fill:enable='gte(t,${endStart.toFixed(2)})'`,
      `drawtext=${fontOpt}text='${endLine}':fontcolor=0xfffbf2:fontsize=${subSize}:x=(w-text_w)/2:y=h-92:enable='gte(t,${endStart.toFixed(2)})'`
    );
  }

  if (params.watermarked) {
    const label =
      params.template.surface === "storycast"
        ? "CASUALMEMORIES PREVIEW"
        : params.template.surface === "b2c"
          ? "POPCORNSNAP PREVIEW"
          : "RUNWAYLOOM PREVIEW";
    postVfParts.push(
      `drawbox=x=0:y=ih-110:w=iw:h=110:color=black@0.55:t=fill`,
      `drawtext=${fontOpt}text='${label}':fontcolor=white@0.85:fontsize=30:x=(w-text_w)/2:y=h-72`
    );
  }

  const musicBedPath = resolveStudioMusicBed(
    params.template.audioProfile,
    params.audioTrackFilename,
    params.template.id
  );
  const audioInputArgs = musicBedPath
    ? ["-stream_loop", "-1", "-i", musicBedPath]
    : [
        "-f",
        "lavfi",
        "-i",
        `sine=frequency=220:sample_rate=48000:duration=${totalDurationSec}`
      ];
  const audioVolume = musicBedPath ? (anyNativeAudio ? "0.34" : "0.52") : "0.08";

  // Build smooth xfade + acrossfade filter_complex across 1..N normalized clips
  const inputArgs: string[] = [];
  for (const p of normalizedPaths) {
    inputArgs.push("-i", p);
  }
  const audioInputIndex = normalizedPaths.length;
  inputArgs.push(...audioInputArgs);

  let videoFilterGraph = "";
  let finalVideoLabel = "[0:v]";
  const nativeAudioChains: string[] = [];
  let nativeAudioLabel = "[0:a]";

  if (normalizedPaths.length === 1) {
    if (postVfParts.length > 0) {
      videoFilterGraph = `[0:v]${postVfParts.join(",")}[vout]`;
      finalVideoLabel = "[vout]";
    }
  } else {
    const chains: string[] = [];
    let currentLabel = "[0:v]";
    let currentAudioLabel = "[0:a]";
    let offset = params.clips[0].durationSec - xfadeDur;

    for (let i = 1; i < normalizedPaths.length; i += 1) {
      const nextLabel = i === normalizedPaths.length - 1 ? "[vxf]" : `[vx${i}]`;
      const nextAudioLabel = i === normalizedPaths.length - 1 ? "[anative]" : `[ax${i}]`;
      chains.push(
        `${currentLabel}[${i}:v]xfade=transition=fade:duration=${xfadeDur}:offset=${Math.max(0.2, offset).toFixed(2)}${nextLabel}`
      );
      nativeAudioChains.push(
        `${currentAudioLabel}[${i}:a]acrossfade=d=${xfadeDur}:c1=tri:c2=tri${nextAudioLabel}`
      );
      currentLabel = nextLabel;
      currentAudioLabel = nextAudioLabel;
      offset += params.clips[i].durationSec - xfadeDur;
    }

    nativeAudioLabel = currentAudioLabel;
    if (postVfParts.length > 0) {
      chains.push(`${currentLabel}${postVfParts.join(",")}[vout]`);
      finalVideoLabel = "[vout]";
    } else {
      finalVideoLabel = currentLabel;
    }
    videoFilterGraph = chains.join(";");
  }

  const fadeOutStart = Math.max(0.5, totalDurationSec - 0.8).toFixed(2);
  const bedFilter = `[${audioInputIndex}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${audioVolume},afade=t=in:st=0:d=0.45,afade=t=out:st=${fadeOutStart}:d=0.8[abed]`;
  const audioFilterParts: string[] = [];

  if (anyNativeAudio) {
    audioFilterParts.push(
      ...nativeAudioChains,
      bedFilter,
      `${nativeAudioLabel}volume=1.0,afade=t=in:st=0:d=0.2,afade=t=out:st=${fadeOutStart}:d=0.8[anorm]`,
      `[anorm][abed]amix=inputs=2:duration=first:dropout_transition=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[aout]`
    );
  } else {
    audioFilterParts.push(bedFilter, `[abed]loudnorm=I=-14:TP=-1.5:LRA=11[aout]`);
  }

  const audioFilter = audioFilterParts.join(";");
  const filterComplex = videoFilterGraph ? `${videoFilterGraph};${audioFilter}` : audioFilter;

  await runFfmpeg([
    ...inputArgs,
    "-filter_complex",
    filterComplex,
    "-map",
    finalVideoLabel,
    "-map",
    "[aout]",
    "-t",
    String(totalDurationSec),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-shortest",
    "-movflags",
    "+faststart",
    finalPath
  ]);

  const hookVariants: NonNullable<AssemblyOutput["hookVariants"]> = [];
  if (params.template.isHookMatrix) {
    for (let i = 0; i < normalizedPaths.length; i += 1) {
      const clip = params.clips[i];
      const hookFile = `${params.jobId}_hook_${i + 1}.mp4`;
      const hookPath = path.join(params.outDir, hookFile);
      await runFfmpeg([
        "-i",
        normalizedPaths[i],
        ...audioInputArgs,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-t",
        "3",
        "-af",
        `volume=${audioVolume},afade=t=in:st=0:d=0.25,afade=t=out:st=2.5:d=0.5`,
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-shortest",
        "-movflags",
        "+faststart",
        hookPath
      ]);
      hookVariants.push({
        hookLabel: clip.hookLabel,
        filePath: hookPath,
        publicUrl: `${params.publicUrlBase}/${hookFile}`
      });
    }
  }

  return {
    id: `asm_${params.jobId}`,
    filePath: finalPath,
    publicUrl: `${params.publicUrlBase}/${finalName}`,
    durationSec: totalDurationSec,
    resolution: resolutionLabel,
    watermarked: params.watermarked,
    audioMixed: true,
    hookVariants: hookVariants.length > 0 ? hookVariants : undefined,
    assembledAt: new Date().toISOString()
  };
}
