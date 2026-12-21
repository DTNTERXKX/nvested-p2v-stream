"""Downloads completed Higgsfield HappyWan hero clips and assembles 1920x1080 -14 LUFS hero sizzle reels for RunwayLoom and PopcornSnap."""
import json
import subprocess
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KEY_PATH = Path(r"C:\Users\booba\Downloads\distro_hub\higgs_api_key.txt")
API_BASE = "https://api.higgsfield.ai"
MANIFEST = ROOT / "marketing" / "hero_sample_jobs.json"
RAW_DIR = ROOT / "marketing" / "hero_sample_raw"
FONT = "C\\:/Windows/Fonts/segoeui.ttf"


def run_ffmpeg(args: list[str]):
    subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", *args], check=True)


def check_and_download(api_key: str, item: dict) -> Path | None:
    out_mp4 = RAW_DIR / f"{item['slug']}.mp4"
    if out_mp4.exists() and out_mp4.stat().st_size > 50_000:
        return out_mp4

    req = urllib.request.Request(
        f"{API_BASE}/requests/{item['request_id']}/status",
        headers={"Authorization": f"Key {api_key}"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    status = (data.get("status") or "").lower()
    print(f"{item['slug']} ({item['request_id']}) => {status}", flush=True)
    if status != "completed":
        return None

    url = (data.get("video") or {}).get("url") or ((data.get("videos") or [{}])[0].get("url"))
    if not url:
        raise RuntimeError(f"No video.url in completed response for {item['slug']}")

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url, timeout=120) as dl:
        out_mp4.write_bytes(dl.read())
    print(f"Downloaded {out_mp4.name} ({out_mp4.stat().st_size // 1024} KB)", flush=True)
    return out_mp4


def assemble_site_reel(site: str, clips: list[Path], audio_path: Path, out_mp4: Path, captions: list[tuple[str, str]], end_title: str, end_sub: str):
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    segs: list[Path] = []
    for idx, clip in enumerate(clips[:3]):
        seg = RAW_DIR / f"_seg_{site}_{idx + 1}.mp4"
        head, sub = captions[idx]
        vf = (
            "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=30,"
            "eq=contrast=1.06:saturation=1.12,"
            "drawbox=x=0:y=870:w=iw:h=150:color=0x0b0c10@0.68:t=fill,"
            f"drawtext=fontfile='{FONT}':text='{head}':fontcolor=0xfffdf8:fontsize=52:x=(w-text_w)/2:y=896,"
            f"drawtext=fontfile='{FONT}':text='{sub}':fontcolor=0xe7c478:fontsize=28:x=(w-text_w)/2:y=962"
        )
        run_ffmpeg([
            "-i", str(clip),
            "-t", "4.6",
            "-vf", vf,
            "-af", "aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo",
            "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "192k",
            str(seg),
        ])
        segs.append(seg)

    end_seg = RAW_DIR / f"_seg_{site}_end.mp4"
    run_ffmpeg([
        "-f", "lavfi", "-i", "color=c=0x0b0c10:s=1920x1080:d=2.4",
        "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
        "-t", "2.4",
        "-map", "0:v:0", "-map", "1:a:0",
        "-vf",
        "drawbox=x=44:y=44:w=iw-88:h=ih-88:color=0xc9a35b@0.75:t=3,"
        f"drawtext=fontfile='{FONT}':text='{end_title}':fontcolor=0xfffdf8:fontsize=76:x=(w-text_w)/2:y=(h/2)-75,"
        f"drawtext=fontfile='{FONT}':text='{end_sub}':fontcolor=0xe7c478:fontsize=34:x=(w-text_w)/2:y=(h/2)+22",
        "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", "30",
        "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "192k", "-shortest",
        str(end_seg),
    ])
    segs.append(end_seg)

    xf = 0.4
    fc = (
        f"[0:v][1:v]xfade=transition=fade:duration={xf}:offset=4.2[v1];"
        f"[v1][2:v]xfade=transition=fade:duration={xf}:offset=8.4[v2];"
        f"[v2][3:v]xfade=transition=fade:duration={xf}:offset=12.6[vout];"
        f"[0:a][1:a]acrossfade=d={xf}:c1=tri:c2=tri[a1];"
        f"[a1][2:a]acrossfade=d={xf}:c1=tri:c2=tri[a2];"
        f"[a2][3:a]acrossfade=d={xf}:c1=tri:c2=tri,volume=1.0,afade=t=in:st=0:d=0.2,afade=t=out:st=14.1:d=0.9[anative];"
        f"[4:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=0.42,afade=t=in:st=0:d=0.35,afade=t=out:st=14.1:d=0.9[abed];"
        f"[anative][abed]amix=inputs=2:duration=first:dropout_transition=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[aout]"
    )
    run_ffmpeg([
        "-i", str(segs[0]),
        "-i", str(segs[1]),
        "-i", str(segs[2]),
        "-i", str(segs[3]),
        "-stream_loop", "-1", "-i", str(audio_path),
        "-filter_complex", fc,
        "-map", "[vout]", "-map", "[aout]",
        "-t", "15.0",
        "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "192k", "-movflags", "+faststart",
        str(out_mp4),
    ])
    for s in segs:
        s.unlink(missing_ok=True)
    print(f"ASSEMBLED {out_mp4} ({out_mp4.stat().st_size // 1024} KB)", flush=True)


def main():
    api_key = KEY_PATH.read_text(encoding="utf-8").strip()
    jobs = json.loads(MANIFEST.read_text(encoding="utf-8"))
    by_site: dict[str, list[Path]] = {"runwayloom": [], "popcornsnap": []}

    for item in jobs:
        p = check_and_download(api_key, item)
        if p:
            by_site[item["site"]].append(p)

    if len(by_site["runwayloom"]) == 3:
        assemble_site_reel(
            "runwayloom",
            by_site["runwayloom"],
            ROOT / "assets" / "audio" / "ad_pulse_bed.mp3",
            ROOT / "apps" / "lookbook-studio" / "public" / "media" / "hero-sizzle.mp4",
            [
                ("FLAT-LAY TO RUNWAY CINEMA", "Exact garment silhouette, drape & print preserved"),
                ("EDITORIAL ATELIER STROBE", "Approve every angle before motion begins"),
                ("MACRO TEXTURE & 3-HOOK AD MATRIX", "9\\:16 Paid Social & 16\\:9 Collection Films"),
            ],
            "RUNWAYLOOM",
            "Editorial Fashion & E-Commerce Cinema  -  NVESTED REALITY",
        )

    if len(by_site["popcornsnap"]) == 3:
        assemble_site_reel(
            "popcornsnap",
            by_site["popcornsnap"],
            ROOT / "assets" / "audio" / "cinematic_bed.mp3",
            ROOT / "apps" / "reelcast" / "public" / "media" / "hero-sizzle.mp4",
            [
                ("1 CASUAL PHOTO -> CINEMA MOVIE", "Star your pet, partner, or family in seconds"),
                ("VOGUE RUNWAY & MOVIE WORLDS", "Approve every frame before rolling camera"),
                ("FREE 5-SECOND PREVIEW CLIP", "9\\:16 Reels & 16\\:9 TV Ready  -  From $9.99"),
            ],
            "POPCORNSNAP",
            "Snap a Casual Photo. Pop Out a Cinema Movie.",
        )


if __name__ == "__main__":
    main()
