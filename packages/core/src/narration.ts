import fs from "node:fs";
import path from "node:path";

const DEFAULT_ELEVENLABS_KEY_PATH = "C:\\Users\\booba\\Downloads\\distro_hub\\eleven_labs_api_key.txt";
// Warm classic storyteller voice (George — warm British narrator on ElevenLabs)
const DEFAULT_NARRATOR_VOICE_ID = "JBFqnCBsd6RMkjVDRZzb";

function resolveElevenLabsKey(): string | undefined {
  const fromEnv = process.env.ELEVENLABS_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  try {
    if (fs.existsSync(DEFAULT_ELEVENLABS_KEY_PATH)) {
      const raw = fs.readFileSync(DEFAULT_ELEVENLABS_KEY_PATH, "utf8").trim();
      const match = raw.match(/(sk_[A-Za-z0-9_-]{16,})/);
      return match ? match[1] : raw.split(/\s+/)[0];
    }
  } catch {
    // Ignore read errors and fall back to instrumental mode
  }
  return undefined;
}

/**
 * Generates a warm spoken storyteller MP3 clip via ElevenLabs TTS (~$0.01-$0.02 per short chapter).
 * Gracefully returns undefined if no key is configured or if the API is unreachable.
 */
export async function synthesizeStoryNarrationMp3(params: {
  text: string;
  outputPath: string;
  voiceId?: string;
}): Promise<string | undefined> {
  const apiKey = resolveElevenLabsKey();
  if (!apiKey) return undefined;

  const cleanText = params.text.trim();
  if (!cleanText) return undefined;

  const voiceId =
    params.voiceId?.trim() ||
    process.env.ELEVENLABS_NARRATOR_VOICE_ID?.trim() ||
    DEFAULT_NARRATOR_VOICE_ID;

  try {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg"
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.56,
            similarity_boost: 0.78,
            style: 0.35,
            use_speaker_boost: true
          }
        })
      }
    );

    if (!res.ok) {
      return undefined;
    }

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 256) return undefined;

    fs.mkdirSync(path.dirname(params.outputPath), { recursive: true });
    fs.writeFileSync(params.outputPath, buf);
    return params.outputPath;
  } catch {
    return undefined;
  }
}
