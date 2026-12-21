"""Idempotently creates/updates the 5 CasualMemories Products + One-Time Prices in Stripe TEST and PROD."""
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

DISTRO_HUB = Path(r"C:\Users\booba\Downloads\distro_hub")

PLANS = [
    (
        "story-mini-reel",
        "STRIPE_PRICE_STORY_1499",
        "CasualMemories - Holiday Keepsake Trailer (1 Min)",
        "1-minute hybrid animated movie starring your whole family (3 AI-animated hero scenes + 6 storybook chapters) with orchestral soundtrack.",
        1499,
    ),
    (
        "story-christmas-short",
        "STRIPE_PRICE_STORY_2499",
        "CasualMemories - 3-Min Family Movie",
        "Full 3-minute hybrid animated movie starring your whole family (6 AI-animated hero scenes + 12 cinematic storybook chapters) in 16:9 or 9:16.",
        2499,
    ),
    (
        "story-digital-storybook",
        "STRIPE_PRICE_STORY_2999",
        "CasualMemories - 5-Min Feature Movie + Storybook PDF",
        "Full 5-minute hybrid animated feature movie starring your whole family (6 AI-animated hero scenes + 18 storybook chapters) + Instant Downloadable Print-Ready Storybook PDF.",
        2999,
    ),
    (
        "story-bedtime-special",
        "STRIPE_PRICE_STORY_3499",
        "CasualMemories - 5-Min Deluxe + Hardcover Discount",
        "Full 5-minute hybrid animated feature movie + Downloadable Storybook PDF + $10 off 8.5x8.5 Printed Hardcover Keepsake Book via Lulu.",
        3499,
    ),
    (
        "story-season-pack",
        "STRIPE_PRICE_STORY_5999",
        "CasualMemories - 3-Story Family Season Pack",
        "3 complete 5-minute narrated whole-family movies (any 3 story worlds) + all 3 Storybook PDFs + FREE Printable Coloring & Activity Book PDF.",
        5999,
    ),
    (
        "story-coloring-book-bump",
        "STRIPE_PRICE_STORY_COLORING_799",
        "CasualMemories - Printable Family Coloring & Activity Book PDF",
        "Instant 8.5x11 printable black-and-white family coloring book PDF converted from all 6 illustrated scenes + bonus activity page.",
        799,
    ),
    (
        "story-hardcover-print",
        "STRIPE_PRICE_STORY_HARDCOVER_3999",
        "CasualMemories - Printed Hardcover Keepsake Storybook (8.5x8.5)",
        "Custom 8.5x8.5 full-color casewrap hardcover keepsake book printed and shipped via Lulu Print-on-Demand.",
        3999,
    ),
]


def extract_sk(path: Path) -> str:
    text = path.read_text(encoding="utf-8")
    m = re.search(r"(sk_(?:test|live)_[A-Za-z0-9]+|rk_(?:test|live)_[A-Za-z0-9]+)", text)
    if not m:
        raise RuntimeError(f"No Stripe secret/restricted key found in {path.name}")
    return m.group(1)


def stripe_req(sk: str, method: str, endpoint: str, data: dict | None = None) -> dict:
    url = f"https://api.stripe.com/v1/{endpoint}"
    body = urllib.parse.urlencode(data).encode("utf-8") if data else None
    headers = {"Authorization": f"Bearer {sk}"}
    if body is not None:
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    req = urllib.request.Request(url, data=body, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            return json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Stripe {method} {endpoint} HTTP {e.code}: {err[:400]}") from e


def main():
    for label, fname in [
        ("TEST", "stripe_api_TEST_api_key.txt"),
        ("PROD", "stripe_api_PROD_api_key.txt"),
    ]:
        sk = extract_sk(DISTRO_HUB / fname)
        print(f"=== STRIPE {label} ===")
        existing_products = stripe_req(sk, "GET", "products?limit=100").get("data", [])
        for plan_id, env_key, name, desc, amount in PLANS:
            prod = next(
                (
                    p
                    for p in existing_products
                    if p.get("active") and p.get("metadata", {}).get("storycast_plan_id") == plan_id
                ),
                None,
            )
            if prod:
                prod = stripe_req(
                    sk,
                    "POST",
                    f"products/{prod['id']}",
                    {
                        "name": name,
                        "description": desc,
                        "metadata[app]": "casualmemories",
                        "metadata[company]": "NVESTED REALITY LLC",
                        "metadata[storycast_plan_id]": plan_id,
                    },
                )
            else:
                prod = stripe_req(
                    sk,
                    "POST",
                    "products",
                    {
                        "name": name,
                        "description": desc,
                        "metadata[app]": "casualmemories",
                        "metadata[company]": "NVESTED REALITY LLC",
                        "metadata[storycast_plan_id]": plan_id,
                    },
                )
            prod_id = prod["id"]
            prices = stripe_req(sk, "GET", f"prices?product={prod_id}&active=true&limit=10").get("data", [])
            price = next(
                (
                    pr
                    for pr in prices
                    if pr.get("unit_amount") == amount
                    and pr.get("currency") == "usd"
                    and pr.get("type") == "one_time"
                ),
                None,
            )
            if not price:
                price = stripe_req(
                    sk,
                    "POST",
                    "prices",
                    {
                        "product": prod_id,
                        "unit_amount": str(amount),
                        "currency": "usd",
                        "metadata[app]": "casualmemories",
                        "metadata[storycast_plan_id]": plan_id,
                    },
                )
            print(f"OK {env_key}={price['id']} -> {prod['name']} (${amount / 100:.2f})")


if __name__ == "__main__":
    main()
