import fs from "node:fs";
import path from "node:path";

const DISTRO_HUB_GEMINI_KEY_PATH =
  "C:\\Users\\booba\\Downloads\\distro_hub\\one_crew_vid_img_studio_gemini_api_key.txt";

export const GEMINI_IMAGE_MODEL = "gemini-3-pro-image";
export const GEMINI_VEO_MODEL = "veo-3.1-fast-generate-preview";

export interface GeminiStatus {
  available: boolean;
  keySource: "env" | "distro_hub" | "none";
  imageModel: string;
  videoAvailable: boolean;
  videoModel: string;
}

/**
 * Resolves the Gemini API key strictly at runtime (never logged, printed, or persisted).
 */
function resolveGeminiKey(): { key?: string; source: GeminiStatus["keySource"] } {
  const envKey = process.env.GEMINI_API_KEY?.trim();
  if (envKey) {
    return { key: envKey, source: "env" };
  }
  const keyPath = process.env.GEMINI_API_KEY_FILE || DISTRO_HUB_GEMINI_KEY_PATH;
  if (fs.existsSync(keyPath)) {
    const raw = fs.readFileSync(keyPath, "utf8").trim();
    if (raw) {
      return { key: raw, source: "distro_hub" };
    }
  }
  return { source: "none" };
}

export function checkGeminiStatus(): GeminiStatus {
  const resolved = resolveGeminiKey();
  return {
    available: Boolean(resolved.key),
    keySource: resolved.source,
    imageModel: GEMINI_IMAGE_MODEL,
    videoAvailable: false,
    videoModel: GEMINI_VEO_MODEL
  };
}

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "image/png";
}

/**
 * Stage 2: Generates a multi-reference keyframe still directly via Gemini 3.1 Flash Image
 * (Nano Banana 2) using the user's dropped local photos as inline_data references.
 */
export async function generateGeminiKeyframeStill(params: {
  prompt: string;
  referenceImagePaths: string[];
  aspectRatio: "9:16" | "4:5" | "16:9" | "1:1" | "3:4";
  outputPath: string;
  rawPrompt?: boolean;
}): Promise<void> {
  const resolved = resolveGeminiKey();
  if (!resolved.key) {
    throw new Error(
      "Gemini API key not found. Set GEMINI_API_KEY or place key in C:\\Users\\booba\\Downloads\\distro_hub\\one_crew_vid_img_studio_gemini_api_key.txt."
    );
  }

  const parts: Array<Record<string, unknown>> = [];
  for (const refPath of params.referenceImagePaths.slice(0, 4)) {
    if (fs.existsSync(refPath)) {
      parts.push({
        inline_data: {
          mime_type: getMimeType(refPath),
          data: fs.readFileSync(refPath).toString("base64")
        }
      });
    }
  }

  parts.push({
    text: params.rawPrompt
      ? params.prompt
      : params.referenceImagePaths.length > 0
        ? `Using the exact subject(s), face(s), markings, or garment shown in the attached reference photo(s), generate one photorealistic editorial still matching this brief: ${params.prompt}`
        : params.prompt
  });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_IMAGE_MODEL}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": resolved.key
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        responseModalities: ["IMAGE"],
        imageConfig: {
          aspectRatio: params.aspectRatio === "4:5" ? "3:4" : params.aspectRatio
        }
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini image generation failed (${res.status}): ${errText.slice(0, 220)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          inlineData?: { data?: string; mimeType?: string };
          inline_data?: { data?: string; mime_type?: string };
        }>;
      };
    }>;
  };

  const outParts = data.candidates?.[0]?.content?.parts || [];
  const imgPart = outParts.find((p) => p.inlineData?.data || p.inline_data?.data);
  const b64 = imgPart?.inlineData?.data || imgPart?.inline_data?.data;

  if (!b64) {
    throw new Error("Gemini returned no image bytes in response.");
  }

  fs.mkdirSync(path.dirname(params.outputPath), { recursive: true });
  fs.writeFileSync(params.outputPath, Buffer.from(b64, "base64"));
}

/**
 * Stage 3 (Veo 3.1 I2V): Ready for when Veo is enabled on the Gemini API project.
 */
export async function submitGeminiVeoI2V(params: {
  stillPath: string;
  prompt: string;
  aspectRatio: "9:16" | "4:5" | "16:9";
}): Promise<{ operationName: string }> {
  const resolved = resolveGeminiKey();
  if (!resolved.key) {
    throw new Error("Gemini API key not found.");
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_VEO_MODEL}:predictLongRunning`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": resolved.key
    },
    body: JSON.stringify({
      instances: [
        {
          prompt: params.prompt,
          image: {
            bytesBase64Encoded: fs.readFileSync(params.stillPath).toString("base64"),
            mimeType: getMimeType(params.stillPath)
          }
        }
      ],
      parameters: {
        aspectRatio: params.aspectRatio === "16:9" ? "16:9" : "9:16",
        durationSeconds: 6
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Gemini Veo I2V is not enabled on this API key (${res.status}). Use SimpliGen Local LTX 2.5 ($0) or fal.ai Cloud LTX-2 for video. Details: ${errText.slice(0, 160)}`
    );
  }

  const data = (await res.json()) as { name?: string };
  if (!data.name) {
    throw new Error("Gemini Veo did not return an operation name.");
  }
  return { operationName: data.name };
}
