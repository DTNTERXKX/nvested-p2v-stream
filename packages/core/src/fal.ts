import fs from "node:fs";
import path from "node:path";
import { createFalClient } from "@fal-ai/client";

const DISTRO_HUB_FAL_KEY_PATH =
  "C:\\Users\\booba\\Downloads\\distro_hub\\fal_api_one_crew_vid_maker_api_key.txt";

export const FAL_IMAGE_EDIT_MODEL = "fal-ai/nano-banana-pro/edit";
export const FAL_IMAGE_T2I_MODEL = "fal-ai/nano-banana-pro";
export const FAL_VIDEO_I2V_MODEL = "alibaba/happy-wan/image-to-video";
export const FAL_MAGI2_I2V_MODEL = "sand-ai/magi-2/image-to-video";

function formatFalError(err: unknown): string {
  if (err && typeof err === "object") {
    const anyErr = err as { message?: string; status?: number; body?: { detail?: unknown; message?: string } };
    const detail =
      typeof anyErr.body?.detail === "string"
        ? anyErr.body.detail
        : anyErr.body?.detail
          ? JSON.stringify(anyErr.body.detail)
          : anyErr.body?.message;
    if (detail) {
      return `fal.ai (${anyErr.status || "error"}): ${detail}`;
    }
    if (anyErr.message) return anyErr.message;
  }
  return String(err || "Unknown fal.ai error");
}

export interface FalStatus {
  available: boolean;
  keySource: "env" | "distro_hub" | "none";
  imageModel: string;
  videoModel: string;
}

/**
 * Resolves the fal.ai API key strictly at runtime (never logged, printed, or persisted).
 */
function resolveFalKey(): { key?: string; source: FalStatus["keySource"] } {
  const envKey = process.env.FAL_KEY?.trim();
  if (envKey) {
    return { key: envKey, source: "env" };
  }
  const keyPath = process.env.FAL_KEY_FILE || DISTRO_HUB_FAL_KEY_PATH;
  if (fs.existsSync(keyPath)) {
    const raw = fs.readFileSync(keyPath, "utf8").trim();
    if (raw) {
      return { key: raw, source: "distro_hub" };
    }
  }
  return { source: "none" };
}

export function checkFalStatus(): FalStatus {
  const resolved = resolveFalKey();
  return {
    available: Boolean(resolved.key),
    keySource: resolved.source,
    imageModel: FAL_IMAGE_EDIT_MODEL,
    videoModel: FAL_VIDEO_I2V_MODEL
  };
}

function getFalClient() {
  const resolved = resolveFalKey();
  if (!resolved.key) {
    throw new Error(
      "fal.ai key not found. Set FAL_KEY or place key in C:\\Users\\booba\\Downloads\\distro_hub\\fal_api_one_crew_vid_maker_api_key.txt."
    );
  }
  return createFalClient({ credentials: resolved.key });
}

export async function uploadLocalImageToFal(filePath: string): Promise<string> {
  const fal = getFalClient();
  const bytes = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mime =
    ext === ".jpg" || ext === ".jpeg"
      ? "image/jpeg"
      : ext === ".webp"
        ? "image/webp"
        : "image/png";
  const file = new File([bytes], path.basename(filePath), { type: mime });
  return await fal.storage.upload(file);
}

/**
 * Generates a real keyframe still on fal.ai using Nano Banana Pro Edit (when reference photos
 * exist) or Nano Banana Pro T2I (fallback), then downloads the PNG/JPG to outputPath.
 */
export async function generateFalKeyframeStill(params: {
  prompt: string;
  referenceImageUrls: string[];
  aspectRatio: "9:16" | "4:5" | "16:9";
  outputPath: string;
}): Promise<void> {
  const fal = getFalClient();
  const hasRefs = params.referenceImageUrls.length > 0;
  const result = hasRefs
    ? ((await fal.subscribe(FAL_IMAGE_EDIT_MODEL, {
        input: {
          prompt: params.prompt,
          image_urls: params.referenceImageUrls.slice(0, 4),
          aspect_ratio: params.aspectRatio,
          num_images: 1,
          output_format: "png" as const
        }
      })) as {
        data?: { images?: Array<{ url: string }> };
        images?: Array<{ url: string }>;
      })
    : ((await fal.subscribe(FAL_IMAGE_T2I_MODEL, {
        input: {
          prompt: params.prompt,
          aspect_ratio: params.aspectRatio,
          num_images: 1,
          output_format: "png" as const
        }
      })) as {
        data?: { images?: Array<{ url: string }> };
        images?: Array<{ url: string }>;
      });

  const imageUrl = result.data?.images?.[0]?.url || result.images?.[0]?.url;
  if (!imageUrl) {
    throw new Error(`fal.ai (${hasRefs ? FAL_IMAGE_EDIT_MODEL : FAL_IMAGE_T2I_MODEL}) returned no image URL.`);
  }

  const resp = await fetch(imageUrl);
  if (!resp.ok) {
    throw new Error(`Failed to download fal.ai still (${resp.status}).`);
  }
  fs.mkdirSync(path.dirname(params.outputPath), { recursive: true });
  fs.writeFileSync(params.outputPath, Buffer.from(await resp.arrayBuffer()));
}

/**
 * Submits an async Wan 2.5 (HappyWan 720p) or MAGI-2 (1080p + audio) I2V job to fal.ai queue.
 */
export async function submitFalVideoI2V(params: {
  stillPath: string;
  prompt: string;
  aspectRatio: "9:16" | "4:5" | "16:9";
  model?: "wan25" | "magi2";
}): Promise<{ requestId: string }> {
  try {
    const fal = getFalClient();
    const uploadedUrl = await uploadLocalImageToFal(params.stillPath);
    const useMagi2 = params.model === "magi2";
    const endpoint = useMagi2 ? FAL_MAGI2_I2V_MODEL : FAL_VIDEO_I2V_MODEL;
    const ratio = params.aspectRatio === "16:9" ? "16:9" : "9:16";

    const queued = useMagi2
      ? await fal.queue.submit(endpoint, {
          input: {
            prompt: params.prompt,
            image_url: uploadedUrl,
            aspect_ratio: ratio,
            duration: 5,
            generate_audio: true,
            enable_prompt_expansion: true
          }
        })
      : await fal.queue.submit(endpoint, {
          input: {
            prompt: params.prompt,
            start_image_url: uploadedUrl,
            aspect_ratio: ratio,
            resolution: "720p",
            duration: 5,
            audio: true
          }
        });

    if (!queued.request_id) {
      throw new Error("fal.ai queue.submit did not return a request_id.");
    }
    return { requestId: queued.request_id };
  } catch (err) {
    throw new Error(formatFalError(err));
  }
}

/**
 * Checks a queued fal.ai Wan 2.5 or MAGI-2 I2V job once; when COMPLETED, downloads the MP4 to targetPath.
 */
export async function pollFalVideoJob(params: {
  requestId: string;
  targetPath: string;
  model?: "wan25" | "magi2";
}): Promise<{ status: "queued" | "running" | "completed" | "failed"; resultPath?: string; error?: string }> {
  try {
    const fal = getFalClient();
    const endpoint = params.model === "magi2" ? FAL_MAGI2_I2V_MODEL : FAL_VIDEO_I2V_MODEL;
    const st = (await fal.queue.status(endpoint, {
      requestId: params.requestId,
      logs: false
    })) as { status?: string };

    const rawStatus = (st.status || "").toUpperCase();
    if (rawStatus === "IN_QUEUE") {
      return { status: "queued" };
    }
    if (rawStatus === "IN_PROGRESS") {
      return { status: "running" };
    }
    if (rawStatus === "COMPLETED") {
      const res = (await fal.queue.result(endpoint, {
        requestId: params.requestId
      })) as { data?: { video?: { url?: string } }; video?: { url?: string } };

      const videoUrl = res.data?.video?.url || res.video?.url;
      if (!videoUrl) {
        return { status: "failed", error: "fal.ai completed job returned no video URL." };
      }
      const resp = await fetch(videoUrl);
      if (!resp.ok) {
        return { status: "failed", error: `Failed to download fal.ai MP4 (${resp.status}).` };
      }
      fs.mkdirSync(path.dirname(params.targetPath), { recursive: true });
      fs.writeFileSync(params.targetPath, Buffer.from(await resp.arrayBuffer()));
      return { status: "completed", resultPath: params.targetPath };
    }

    return { status: "failed", error: `fal.ai job status: ${rawStatus || "UNKNOWN"}` };
  } catch (err) {
    return { status: "failed", error: formatFalError(err) };
  }
}
