"""Builds 9:16 and 16:9 StoryCast Christmas Launch Sizzle Reels with layered HappyWan native audio + seasonal score."""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JOB_DIR = ROOT / ".p2v-data" / "media" / "jobs" / "shoot_618cb214"
AUDIO = ROOT / "assets" / "audio" / "cinematic_bed.mp3"
OUT_DIR = ROOT / "marketing" / "STORYCAST_SIZZLE_REEL"
PUBLIC_HERO = ROOT / "apps" / "storycast" / "public" / "media" / "hero-sizzle.mp4"
OUT_DIR.mkdir(parents=True, exist_ok=True)
PUBLIC_HERO.parent.mkdir(parents=True, exist_ok=True)
FONT = "C\\:/Windows/Fonts/segoeui.ttf"


def run(args: list[str]):
    subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", *args], check=True)


def has_audio(path: Path) -> bool:
    res = subprocess.run(
        [
            "ffprobe", "-v", "error", "-select_streams", "a",
            "-show_entries", "stream=codec_type", "-of", "csv=p=0", str(path)
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    return "audio" in (res.stdout or "")


def build_sizzle(mode: str):
    is_wide = mode == "16x9"
    w, h = (1920, 1080) if is_wide else (1080, 1920)
    f_big = 64 if is_wide else 54
    f_sub = 34 if is_wide else 30

    clips = sorted(JOB_DIR.glob("shoot_618cb214_fal_clip_*.mp4"))
    if len(clips) < 3:
        raise RuntimeError(f"Expected 3 HappyWan clips in {JOB_DIR}, found {len(clips)}")

    seg_paths = []
    captions = [
        ("1 PHONE PHOTO -> CHRISTMAS MOVIE", "Starring your kids in 3D or 2D animation"),
        ("APPROVE EVERY SCENE FIRST", "Santa, Snowman, Polar Train, Dinos & Space"),
        ("16\\:9 TV & 9\\:16 REELS READY", "CasualMemories  -  Ready in Minutes  -  From $14.99"),
    ]

    for idx, clip in enumerate(clips[:3]):
        seg = OUT_DIR / f"_seg_{mode}_{idx + 1}.mp4"
        head, sub = captions[idx]
        box_y = h - 250 if is_wide else h - 380
        head_y = box_y + 34
        sub_y = box_y + 112
        vf = (
            f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps=30,"
            f"eq=contrast=1.08:saturation=1.18:brightness=0.02,"
            f"drawbox=x=0:y={box_y}:w=iw:h=180:color=0x141b2d@0.72:t=fill,"
            f"drawtext=fontfile='{FONT}':text='{head}':fontcolor=0xfffdf8:fontsize={f_big}:x=(w-text_w)/2:y={head_y},"
            f"drawtext=fontfile='{FONT}':text='{sub}':fontcolor=0xf5d08a:fontsize={f_sub}:x=(w-text_w)/2:y={sub_y}"
        )
        if has_audio(clip):
            run([
                "-i", str(clip),
                "-t", "4.6",
                "-vf", vf,
                "-af", "aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo",
                "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "192k",
                str(seg),
            ])
        else:
            run([
                "-i", str(clip),
                "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
                "-t", "4.6",
                "-map", "0:v:0", "-map", "1:a:0",
                "-vf", vf,
                "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "192k", "-shortest",
                str(seg),
            ])
        seg_paths.append(seg)

    # Final CTA end card (2.6s) with silent stereo bed so acrossfade chains cleanly
    end_seg = OUT_DIR / f"_seg_{mode}_end.mp4"
    run([
        "-f", "lavfi", "-i", f"color=c=0x141b2d:s={w}x{h}:d=2.6",
        "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
        "-t", "2.6",
        "-map", "0:v:0", "-map", "1:a:0",
        "-vf",
        f"drawbox=x=40:y=40:w=iw-80:h=ih-80:color=0xd99b26@0.75:t=4,"
        f"drawtext=fontfile='{FONT}':text='CASUALMEMORIES':fontcolor=0xfffdf8:fontsize={f_big + 14}:x=(w-text_w)/2:y=(h/2)-90,"
        f"drawtext=fontfile='{FONT}':text='Turn 1 Family Photo Into a Christmas Movie':fontcolor=0xf5d08a:fontsize={f_sub + 4}:x=(w-text_w)/2:y=(h/2)+10,"
        f"drawtext=fontfile='{FONT}':text='16\\:9 TV & 9\\:16 REELS  -  FROM $14.99':fontcolor=0xfffdf8@0.86:fontsize={f_sub - 4}:x=(w-text_w)/2:y=(h/2)+74",
        "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", "30",
        "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "192k", "-shortest",
        str(end_seg),
    ])
    seg_paths.append(end_seg)

    # Chain smooth xfade + acrossfade + Christmas sleigh bells orchestral bed + -14 LUFS broadcast master
    xf = 0.4
    out_mp4 = OUT_DIR / f"STORYCAST_SIZZLE_{mode}.mp4"
    fc = (
        f"[0:v][1:v]xfade=transition=fade:duration={xf}:offset=4.2[v1];"
        f"[v1][2:v]xfade=transition=fade:duration={xf}:offset=8.4[v2];"
        f"[v2][3:v]xfade=transition=fade:duration={xf}:offset=12.6[vout];"
        f"[0:a][1:a]acrossfade=d={xf}:c1=tri:c2=tri[a1];"
        f"[a1][2:a]acrossfade=d={xf}:c1=tri:c2=tri[a2];"
        f"[a2][3:a]acrossfade=d={xf}:c1=tri:c2=tri,volume=1.05,afade=t=in:st=0:d=0.25,afade=t=out:st=14.3:d=0.9[anative];"
        f"[4:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=0.42,afade=t=in:st=0:d=0.35,afade=t=out:st=14.3:d=0.9[abed];"
        f"[anative][abed]amix=inputs=2:duration=first:dropout_transition=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[aout]"
    )
    run([
        "-i", str(seg_paths[0]),
        "-i", str(seg_paths[1]),
        "-i", str(seg_paths[2]),
        "-i", str(seg_paths[3]),
        "-stream_loop", "-1", "-i", str(AUDIO),
        "-filter_complex", fc,
        "-map", "[vout]", "-map", "[aout]",
        "-t", "15.2",
        "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "192k", "-movflags", "+faststart",
        str(out_mp4),
    ])
    for s in seg_paths:
        s.unlink(missing_ok=True)
    print(f"Built {out_mp4} ({out_mp4.stat().st_size // 1024} KB)")

    if mode == "16x9":
        shutil.copy2(out_mp4, PUBLIC_HERO)
        print(f"Updated public hero sizzle: {PUBLIC_HERO}")


if __name__ == "__main__":
    build_sizzle("9x16")
    build_sizzle("16x9")
