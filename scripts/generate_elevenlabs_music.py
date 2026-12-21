"""Generates 5 theatrical orchestral StoryCast soundtracks via ElevenLabs Music API."""
import json
import shutil
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "assets" / "audio"
BACKUP_DIR = AUDIO_DIR / "_synth_backup"
KEY_PATH = Path(r"C:\Users\booba\Downloads\distro_hub\eleven_labs_api_key.txt")

TRACKS = [
    (
        "christmas_sleigh_bells.mp3",
        "Joyful, lush theatrical Christmas orchestra in the style of classic holiday animated films. "
        "Sparkling celesta melody, warm sweeping strings, crisp real sleigh bells, cheerful pizzicato, "
        "bright French horn counter-melody, and a heartwarming magical crescendo. Studio-recorded cinematic mix, "
        "strictly instrumental, no vocals.",
    ),
    (
        "snowy_wonder_waltz.mp3",
        "Enchanting winter wonderland orchestral waltz in 3/4 time for a magical animated holiday movie. "
        "Shimmering harp arpeggios, delicate glockenspiel and celesta sparkles, soaring emotional violins, "
        "warm French horns, gentle soft sleigh bells, evoking wonder and falling snow on Christmas Eve. "
        "Theatrical film score production, strictly instrumental, no vocals.",
    ),
    (
        "holiday_music_box_lullaby.mp3",
        "Cozy, dreamy storybook bedtime score for a warm animated family film. "
        "Intimate vintage music box celesta playing a tender lullaby motif, accompanied by soft acoustic harp, "
        "lush velvety cello and warm string ensemble swells, comforting and nostalgic fireplace warmth. "
        "High-fidelity orchestral recording, strictly instrumental, no vocals.",
    ),
    (
        "upbeat_dino_adventure.mp3",
        "Grand, playful family adventure orchestral score for a 3D animated kids movie. "
        "Bouncy marimba and woodwind motifs, heroic soaring brass fanfare, exciting light orchestral percussion, "
        "sweeping strings full of discovery, joy, and prehistoric wonder. Crisp Hollywood animation mix, "
        "strictly instrumental, no vocals.",
    ),
    (
        "cosmic_rocket_wonder.mp3",
        "Wonder-filled animated space adventure film score for kids and families. "
        "Shimmering warm analog synth pads blended seamlessly with lush symphonic strings, sparkling celesta "
        "arpeggios, uplifting French horn theme, and an exhilarating magical lift-off feel. "
        "Theatrical cinematic mix, strictly instrumental, no vocals.",
    ),
]


def get_remaining_credits(api_key: str) -> int:
    req = urllib.request.Request(
        "https://api.elevenlabs.io/v1/user/subscription",
        headers={"xi-api-key": api_key},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        return int(data["character_limit"]) - int(data["character_count"])


def generate_track(api_key: str, filename: str, prompt: str, length_ms: int = 35000):
    url = "https://api.elevenlabs.io/v1/music?output_format=mp3_44100_192"
    payload = json.dumps(
        {
            "prompt": prompt,
            "music_length_ms": length_ms,
            "force_instrumental": True,
        }
    ).encode("utf-8")

    req = urllib.request.Request(
        url,
        data=payload,
        method="POST",
        headers={
            "xi-api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "audio/mpeg",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            audio_bytes = resp.read()
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"ElevenLabs Music API error {e.code} for {filename}: {body[:400]}") from e

    if len(audio_bytes) < 50_000:
        raise RuntimeError(f"Unexpectedly small audio response ({len(audio_bytes)} bytes) for {filename}")

    target = AUDIO_DIR / filename
    if target.exists():
        BACKUP_DIR.mkdir(parents=True, exist_ok=True)
        backup = BACKUP_DIR / filename
        if not backup.exists():
            shutil.copy2(target, backup)

    tmp = target.with_suffix(".mp3.tmp")
    tmp.write_bytes(audio_bytes)
    tmp.replace(target)
    print(f"OK {filename}: {len(audio_bytes) // 1024} KB", flush=True)


def main():
    api_key = KEY_PATH.read_text(encoding="utf-8").strip()
    before = get_remaining_credits(api_key)
    print(f"Credits before: {before}", flush=True)
    for filename, prompt in TRACKS:
        generate_track(api_key, filename, prompt)
    after = get_remaining_credits(api_key)
    print(f"Credits after: {after} (used: {before - after})", flush=True)


if __name__ == "__main__":
    main()
