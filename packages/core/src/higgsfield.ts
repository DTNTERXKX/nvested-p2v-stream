import fs from "node:fs";
import path from "node:path";

const DISTRO_HUB_HIGGSFIELD_KEY_PATH =
  "C:\\Users\\booba\\Downloads\\distro_hub\\higgs_api_key.txt";

export const HIGGSFIELD_API_BASE = "https://api.higgsfield.ai";
export const HIGGSFIELD_HAPPY_WAN_MODEL = "alibaba/happy-wan/image-to-video";

export interface HiggsfieldStatus {
  available: boolean;
  keySource: "env" | "distro_hub" | "none";
  videoModel: string;
}

/**
 * Resolves the Higgsfield API credentials (KEY_ID:KEY_SECRET) strictly at runtime.
 * Never logs, prints, or persists credentials.
 */
function resolveHiggsfieldKey(): { key?: string; source: HiggsfieldStatus["keySource"] } {
  const envKey = (
    process.env.HF_KEY ||
    process.env.HF_CREDENTIALS ||
    process.env.HIGGSFIELD_API_KEY
  )?.trim();
  if (envKey) {
    return { key: envKey, source: "env" };
  }
  const keyPath = process.env.HIGGSFIELD_API_KEY_FILE || DISTRO_HUB_HIGGSFIELD_KEY_PATH;
  if (fs.existsSync(keyPath)) {
    const raw = fs.readFileSync(keyPath, "utf8").trim();
    if (raw) {
      return { key: raw, source: "distro_hub" };
    }
  }
  return { source: "none" };
}

export function checkHiggsfieldStatus(): HiggsfieldStatus {
  const resolved = resolveHiggsfieldKey();
  return {
    available: Boolean(resolved.key),
    keySource: resolved.source,
    videoModel: HIGGSFIELD_HAPPY_WAN_MODEL
  };
}

function requireHiggsfieldKey(): string {
  const resolved = resolveHiggsfieldKey();
  if (!resolved.key) {
    throw new Error(
      "Higgsfield API key not found. Set HF_KEY (KEY_ID:KEY_SECRET) or place key in C:\\Users\\booba\\Downloads\\distro_hub\\higgs_api_key.txt."
    );
  }
  return resolved.key;
}

function getImageMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "image/png";
}

/**
 * Step 1: Uploads a local keyframe image via Higgsfield's presigned upload endpoint
 * and returns the temporary public HTTPS URL for model input.
 */
export async function uploadLocalImageToHiggsfield(filePath: string): Promise<string> {
  const key = requireHiggsfieldKey();
  const contentType = getImageMimeType(filePath);

  const presignRes = await fetch(`${HIGGSFIELD_API_BASE}/files/generate-upload-url`, {
    method: "POST",
    headers: {
      Authorization: `Key ${key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ content_type: contentType })
  });

  if (!presignRes.ok) {
    const errText = await presignRes.text().catch(() => "");
    throw new Error(`Higgsfield upload URL failed (${presignRes.status}): ${errText.slice(0, 260)}`);
  }

  const presign = (await presignRes.json()) as {
    public_url?: string;
    upload_url?: string;
    upload_headers?: Record<string, string>;
  };

  if (!presign.upload_url || !presign.public_url) {
    throw new Error("Higgsfield presigned upload response missing upload_url or public_url.");
  }

  const bytes = fs.readFileSync(filePath);
  const uploadHeaders: Record<string, string> = {
    ...(presign.upload_headers || {}),
    "Content-Type": presign.upload_headers?.["Content-Type"] || contentType
  };

  // Do NOT send Higgsfield API credentials to the presigned storage URL
  const putRes = await fetch(presign.upload_url, {
    method: "PUT",
    headers: uploadHeaders,
    body: bytes
  });

  if (!putRes.ok) {
    const putErr = await putRes.text().catch(() => "");
    throw new Error(`Higgsfield binary image PUT failed (${putRes.status}): ${putErr.slice(0, 220)}`);
  }

  return presign.public_url;
}

/**
 * Step 2: Submits an asynchronous Happy Wan Image-to-Video request on Higgsfield API.
 * Endpoint: POST https://api.higgsfield.ai/alibaba/happy-wan/image-to-video
 */
export async function submitHiggsfieldVideoI2V(params: {
  stillPath: string;
  prompt: string;
  aspectRatio: "9:16" | "4:5" | "16:9";
  durationSec?: number;
  resolution?: "480p" | "720p" | "1080p";
}): Promise<{ requestId: string; statusUrl?: string }> {
  const key = requireHiggsfieldKey();
  const imageUrl = await uploadLocalImageToHiggsfield(params.stillPath);

  const hfAspect =
    params.aspectRatio === "16:9"
      ? "16:9"
      : params.aspectRatio === "9:16"
        ? "9:16"
        : "auto";

  const payload = {
    mode: "i2v",
    prompt: params.prompt,
    image_url: imageUrl,
    duration: Math.max(2, Math.min(45, Math.round(params.durationSec || 5))),
    resolution: params.resolution || "720p",
    aspect_ratio: hfAspect,
    generate_audio: true
  };

  const res = await fetch(`${HIGGSFIELD_API_BASE}/${HIGGSFIELD_HAPPY_WAN_MODEL}`, {
    method: "POST",
    headers: {
      Authorization: `Key ${key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Higgsfield HappyWan submit failed (${res.status}): ${errText.slice(0, 320)}`);
  }

  const data = (await res.json()) as {
    request_id?: string;
    status_url?: string;
    status?: string;
  };

  if (!data.request_id) {
    throw new Error("Higgsfield HappyWan submit did not return a request_id.");
  }

  return {
    requestId: data.request_id,
    statusUrl: data.status_url
  };
}

/**
 * Step 3: Single non-blocking status check for a Higgsfield HappyWan video job.
 * Endpoint: GET https://api.higgsfield.ai/requests/{request_id}/status
 */
export async function pollHiggsfieldVideoJob(params: {
  requestId: string;
  targetPath: string;
}): Promise<{ status: string; resultPath?: string; error?: string }> {
  const key = requireHiggsfieldKey();

  const res = await fetch(
    `${HIGGSFIELD_API_BASE}/requests/${encodeURIComponent(params.requestId)}/status`,
    {
      method: "GET",
      headers: {
        Authorization: `Key ${key}`
      }
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return {
      status: "failed",
      error: `Higgsfield status check failed (${res.status}): ${errText.slice(0, 260)}`
    };
  }

  const data = (await res.json()) as {
    status?: string;
    error?: string;
    video?: { url?: string };
    videos?: Array<{ url?: string }>;
  };

  const rawStatus = (data.status || "queued").toLowerCase();

  if (rawStatus === "failed" || rawStatus === "nsfw" || rawStatus === "canceled" || rawStatus === "cancelled") {
    return {
      status: rawStatus === "nsfw" ? "failed" : rawStatus,
      error: data.error || `Higgsfield request ${params.requestId} ended with status: ${rawStatus}`
    };
  }

  if (rawStatus === "completed") {
    const videoUrl = data.video?.url || data.videos?.[0]?.url;
    if (!videoUrl) {
      return {
        status: "failed",
        error: "Higgsfield job completed without a video.url in response."
      };
    }

    const dl = await fetch(videoUrl);
    if (!dl.ok) {
      return {
        status: "failed",
        error: `Failed to download completed Higgsfield video (${dl.status}).`
      };
    }

    const buf = Buffer.from(await dl.arrayBuffer());
    fs.mkdirSync(path.dirname(params.targetPath), { recursive: true });
    fs.writeFileSync(params.targetPath, buf);
    return { status: "completed", resultPath: params.targetPath };
  }

  return { status: rawStatus };
}
