"""Idempotently creates/verifies ReelCast (B2C) and Lookbook Studio (B2B) Products & Prices in Stripe TEST and PROD."""
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

DISTRO_HUB = Path(r"C:\Users\booba\Downloads\distro_hub")

# (plan_id, app_tag, env_key, name, description, unit_amount_cents, interval: one_time|month|year)
PLANS = [
    (
        "b2c-mini-drop",
        "popcornsnap",
        "STRIPE_PRICE_B2C_MINI_999",
        "PopcornSnap - Mini Reel Drop",
        "6 HD cinema stills + 2 approved motion clips stitched into a 10s reel with soundtrack.",
        999,
        "one_time",
    ),
    (
        "b2c-pack-standard",
        "popcornsnap",
        "STRIPE_PRICE_B2C_PACK_1499",
        "PopcornSnap - Director Shoot Pack",
        "15 HD unwatermarked portraits + 3 approved motion clips stitched into a 12-15s reel with cinema score.",
        1499,
        "one_time",
    ),
    (
        "b2c-vip-annual",
        "popcornsnap",
        "STRIPE_PRICE_B2C_VIP_3900",
        "PopcornSnap - Annual VIP Pass",
        "Discounted pack credits all year, early drop access, and unlimited saved Pet, Couple & Family Cards.",
        3900,
        "year",
    ),
    (
        "b2b-starter",
        "runwayloom",
        "STRIPE_PRICE_B2B_STARTER_49",
        "RunwayLoom - Starter",
        "1 Brand Workspace, 3 locked Brand Talent Cards, 15 SKU shoots/mo, full commercial ad rights.",
        4900,
        "month",
    ),
    (
        "b2b-growth",
        "runwayloom",
        "STRIPE_PRICE_B2B_GROWTH_99",
        "RunwayLoom - Growth",
        "3 Brand Workspaces, unlimited Brand Talent Cards, 40 SKU shoots/mo, 3-Hook Paid Social Matrix exports.",
        9900,
        "month",
    ),
    (
        "b2b-agency",
        "runwayloom",
        "STRIPE_PRICE_B2B_AGENCY_249",
        "RunwayLoom - Agency",
        "Multi-client workspaces, white-label review links, priority render queue, bulk SKU ingestion.",
        24900,
        "month",
    ),
]


def extract_sk(path: Path) -> str:
    text = path.read_text(encoding="utf-8")
    m = re.search(r"(sk_(?:test|live)_[A-Za-z0-9]+|rk_(?:test|live)_[A-Za-z0-9]+)", text)
    if not m:
        raise RuntimeError(f"No Stripe key found in {path.name}")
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
        for plan_id, app_tag, env_key, name, desc, amount, interval in PLANS:
            prod = next(
                (
                    p
                    for p in existing_products
                    if p.get("active") and p.get("metadata", {}).get("p2v_plan_id") == plan_id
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
                        "metadata[app]": app_tag,
                        "metadata[company]": "NVESTED REALITY LLC",
                        "metadata[p2v_plan_id]": plan_id,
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
                        "metadata[app]": app_tag,
                        "metadata[company]": "NVESTED REALITY LLC",
                        "metadata[p2v_plan_id]": plan_id,
                    },
                )
            prod_id = prod["id"]
            prices = stripe_req(sk, "GET", f"prices?product={prod_id}&active=true&limit=10").get("data", [])
            want_type = "one_time" if interval == "one_time" else "recurring"
            price = next(
                (
                    pr
                    for pr in prices
                    if pr.get("unit_amount") == amount
                    and pr.get("currency") == "usd"
                    and pr.get("type") == want_type
                    and (interval == "one_time" or (pr.get("recurring") or {}).get("interval") == interval)
                ),
                None,
            )
            if not price:
                payload = {
                    "product": prod_id,
                    "unit_amount": str(amount),
                    "currency": "usd",
                    "metadata[app]": app_tag,
                    "metadata[p2v_plan_id]": plan_id,
                }
                if interval != "one_time":
                    payload["recurring[interval]"] = interval
                price = stripe_req(sk, "POST", "prices", payload)
            suffix = "" if interval == "one_time" else f"/{interval}"
            print(f"{env_key}={price['id']}  # {name} (${amount / 100:.2f}{suffix})")


if __name__ == "__main__":
    main()
