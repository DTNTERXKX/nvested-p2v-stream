import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface SimpliGenStatus {
  available: boolean;
  engineRunning: boolean;
  localReady: boolean;
  baseUrl?: string;
  presetId: string;
  error?: string;
}

export interface SimpliGenJobState {
  jobId: string;
  status: string;
  resultPath?: string;
  error?: string;
}

const DEFAULT_PRESET_ID = "ltx-2.5-video-pack:ltx-2.5-i2v-int8";
const DEFAULT_PACK_ID = "ltx-2.5-video-pack";

function readTokenFromCodexConfig(): string | undefined {
  const codexHome = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
  const configPath = path.join(codexHome, "config.toml");
  if (!fs.existsSync(configPath)) return undefined;
  try {
    const raw = fs.readFileSync(configPath, "utf8");
    const match = raw.match(/SIMPLIGEN_TOKEN\s*=\s*"([^"]+)"/);
    return match?.[1];
  } catch {
    return undefined;
  }
}

function resolveSimpliGenConnection(): { baseUrl: string; token: string } {
  const token = process.env.SIMPLIGEN_TOKEN || readTokenFromCodexConfig();
  if (!token) {
    throw new Error("SIMPLIGEN_TOKEN not found in environment or ~/.codex/config.toml.");
  }

  let port = process.env.SIMPLIGEN_API_PORT ? Number(process.env.SIMPLIGEN_API_PORT) : undefined;
  if (!port) {
    const appData = process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
    const userDataDir = process.env.SIMPLIGEN_USERDATA_DIR || path.join(appData, "simpligen");
    const apiFile = path.join(userDataDir, "agent-api.json");
    if (fs.existsSync(apiFile)) {
      const parsed = JSON.parse(fs.readFileSync(apiFile, "utf8")) as { port?: number };
      port = parsed.port;
    }
  }

  if (!port || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Could not discover SimpliGen local API port from %APPDATA%/simpligen/agent-api.json.");
  }

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    token
  };
}

async function callSimpliGen<T>(route: string, body?: unknown): Promise<T> {
  const { baseUrl, token } = resolveSimpliGenConnection();
  const res = await fetch(`${baseUrl}${route}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`SimpliGen ${route} failed (${res.status}): ${text.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

export async function checkSimpliGenStatus(): Promise<SimpliGenStatus> {
  try {
    const conn = resolveSimpliGenConnection();
    const status = await callSimpliGen<{ engineRunning?: boolean }>("/status");
    const caps = await callSimpliGen<{
      capabilities?: Array<{ presetId: string; localReady?: boolean }>;
    }>("/capabilities");
    const h3 = caps.capabilities?.find((c) => c.presetId === DEFAULT_PRESET_ID);

    return {
      available: Boolean(status.engineRunning && h3?.localReady),
      engineRunning: Boolean(status.engineRunning),
      localReady: Boolean(h3?.localReady),
      baseUrl: conn.baseUrl,
      presetId: DEFAULT_PRESET_ID
    };
  } catch (err) {
    return {
      available: false,
      engineRunning: false,
      localReady: false,
      presetId: DEFAULT_PRESET_ID,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}

export async function uploadStillToSimpliGen(imagePath: string): Promise<string> {
  const bytes = fs.readFileSync(imagePath);
  const res = await callSimpliGen<{ handle?: string }>("/uploads", {
    filename: path.basename(imagePath),
    dataBase64: bytes.toString("base64")
  });
  if (!res.handle) {
    throw new Error("SimpliGen /uploads did not return a handle.");
  }
  return res.handle;
}

export async function submitSimpliGenI2V(params: {
  imagePath: string;
  prompt: string;
  aspectRatio: "9:16" | "16:9" | "4:5";
  durationSeconds?: number;
  resolution?: string;
}): Promise<{ jobId: string }> {
  const handle = await uploadStillToSimpliGen(params.imagePath);
  const ratio = params.aspectRatio === "4:5" ? "9:16" : params.aspectRatio;
  const durationSeconds = Math.min(20, Math.max(3, Math.round(params.durationSeconds || 5)));

  const res = await callSimpliGen<{ jobId?: string }>("/generate", {
    presetId: DEFAULT_PRESET_ID,
    packId: DEFAULT_PACK_ID,
    mediaType: "video",
    backend: "local",
    prompt: params.prompt,
    image: handle,
    options: {
      durationSeconds,
      resolution: params.resolution || "720p",
      aspectRatio: ratio
    }
  });

  if (!res.jobId) {
    throw new Error("SimpliGen /generate did not return a jobId.");
  }
  return { jobId: res.jobId };
}

export async function getSimpliGenJob(jobId: string): Promise<SimpliGenJobState> {
  const res = await callSimpliGen<{
    job?: { status?: string; resultPath?: string; error?: string };
  }>(`/jobs/${encodeURIComponent(jobId)}`);
  return {
    jobId,
    status: res.job?.status || "unknown",
    resultPath: res.job?.resultPath,
    error: res.job?.error
  };
}
