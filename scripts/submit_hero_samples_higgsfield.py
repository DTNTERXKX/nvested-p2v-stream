"""Submits 6 720p 5s hero sample clips (3 RunwayLoom + 3 PopcornSnap) to Higgsfield HappyWan API."""
import json
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KEY_PATH = Path(r"C:\Users\booba\Downloads\distro_hub\higgs_api_key.txt")
API_BASE = "https://api.higgsfield.ai"
MODEL = "alibaba/happy-wan/image-to-video"
MANIFEST = ROOT / "marketing" / "hero_sample_jobs.json"

CLIPS = [
    {
        "site": "runwayloom",
        "slug": "rl_1_crosswalk",
        "image": str(ROOT / "apps" / "lookbook-studio" / "public" / "showcase" / "b2b-crosswalk-stride.jpg"),
        "prompt": (
            "Smooth 50mm gimbal tracking walk along a sunlit SoHo crosswalk; model takes two confident editorial "
            "strides forward with natural heavyweight hoodie fabric drape and subtle city daylight parallax. "
            "Soft urban street ambience, crisp footsteps, Vogue fashion film look, one continuous shot."
        ),
    },
    {
        "site": "runwayloom",
        "slug": "rl_2_strobe",
        "image": str(ROOT / "apps" / "lookbook-studio" / "public" / "showcase" / "b2b-studio-strobe.jpg"),
        "prompt": (
            "Slow luxury editorial camera push-in on a seamless ivory cyclorama studio; model executes a poised "
            "shoulder turn as the architectural cream trench coat flows smoothly under crisp strobe lighting. "
            "Subtle camera shutter clicks and quiet studio room tone, medium format film aesthetic."
        ),
    },
    {
        "site": "runwayloom",
        "slug": "rl_3_macro",
        "image": str(ROOT / "apps" / "lookbook-studio" / "public" / "showcase" / "b2b-macro-texture.jpg"),
        "prompt": (
            "Ultra-smooth precision macro slider pan across charcoal wool-cashmere lapel, brushed antique brass "
            "button, and hand-stitched seam under warm raking studio light, shallow depth of field glistening softly. "
            "Subtle tactile fabric rustle, luxury Net-a-Porter campaign film look."
        ),
    },
    {
        "site": "popcornsnap",
        "slug": "ps_1_corgi",
        "image": str(ROOT / "apps" / "reelcast" / "public" / "showcase" / "b2c-pet-detective.jpg"),
        "prompt": (
            "Symmetrical Wes Anderson dead-center cinema dolly push-in; adorable corgi detective blinks naturally "
            "with a curious ear twitch and gentle head tilt in the pastel grand hotel lobby as warm dust motes drift. "
            "Whimsical hotel bell chime and soft ambient room tone, 35mm cinema film look."
        ),
    },
    {
        "site": "popcornsnap",
        "slug": "ps_2_frenchie",
        "image": str(ROOT / "apps" / "reelcast" / "public" / "showcase" / "b2c-vogue-pet.jpg"),
        "prompt": (
            "Low-angle forward tracking glide along a glossy Milan fashion week runway; stylish French Bulldog in "
            "tiny tortoiseshell sunglasses and velvet trench coat struts proudly toward camera as warm golden "
            "paparazzi camera flashes pop in the background. Cheerful crowd applause and shutter clicks."
        ),
    },
    {
        "site": "popcornsnap",
        "slug": "ps_3_vhs",
        "image": str(ROOT / "apps" / "reelcast" / "public" / "showcase" / "b2c-vhs-date.jpg"),
        "prompt": (
            "Warm candid 1990s cinema handheld sway under glowing retro neighborhood movie theater marquee lights at "
            "dusk; joyful couple laughs warmly and shares popcorn together with natural smiles and subtle golden "
            "halation. Warm laughter and nostalgic evening street ambience."
        ),
    },
]


def upload_image(api_key: str, image_path: Path) -> str:
    presign_req = urllib.request.Request(
        f"{API_BASE}/files/generate-upload-url",
        data=json.dumps({"content_type": "image/jpeg"}).encode("utf-8"),
        method="POST",
        headers={"Authorization": f"Key {api_key}", "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(presign_req, timeout=30) as resp:
        presign = json.loads(resp.read().decode("utf-8"))

    upload_headers = dict(presign.get("upload_headers") or {})
    upload_headers.setdefault("Content-Type", "image/jpeg")
    put_req = urllib.request.Request(
        presign["upload_url"],
        data=image_path.read_bytes(),
        method="PUT",
        headers=upload_headers,
    )
    with urllib.request.urlopen(put_req, timeout=60) as put_resp:
        if put_resp.status not in (200, 201, 204):
            raise RuntimeError(f"Upload PUT failed with HTTP {put_resp.status}")

    return presign["public_url"]


def submit_clip(api_key: str, public_url: str, prompt: str) -> dict:
    payload = {
        "mode": "i2v",
        "prompt": prompt,
        "image_url": public_url,
        "duration": 5,
        "resolution": "720p",
        "aspect_ratio": "16:9",
        "generate_audio": True,
    }
    req = urllib.request.Request(
        f"{API_BASE}/{MODEL}",
        data=json.dumps(payload).encode("utf-8"),
        method="POST",
        headers={"Authorization": f"Key {api_key}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Higgsfield submit HTTP {e.code}: {body[:300]}") from e


def main():
    api_key = KEY_PATH.read_text(encoding="utf-8").strip()
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    results = []
    for item in CLIPS:
        img = Path(item["image"])
        pub_url = upload_image(api_key, img)
        sub = submit_clip(api_key, pub_url, item["prompt"])
        req_id = sub["request_id"]
        print(f"SUBMITTED {item['slug']} ({item['site']}) => {req_id}", flush=True)
        results.append(
            {
                "site": item["site"],
                "slug": item["slug"],
                "request_id": req_id,
                "status_url": sub.get("status_url"),
            }
        )
    MANIFEST.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(f"Saved manifest: {MANIFEST}")


if __name__ == "__main__":
    main()
