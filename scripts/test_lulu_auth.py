"""Zero-cost Lulu Print API OAuth2 + 24-page 8.5x8.5 hardcover cost calculation check."""
import json
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

B64_PATH = Path(r"C:\Users\booba\Downloads\distro_hub\lulu_api_bas264_api_key.txt")


def load_basic_b64() -> str:
    raw = B64_PATH.read_text(encoding="utf-8").strip()
    lines = [ln.strip() for ln in raw.splitlines() if ln.strip()]
    token = lines[-1]
    if token.lower().startswith("basic "):
        token = token[6:].strip()
    if ":" in token and not token.endswith("="):
        token = token.split(":", 1)[1].strip()
    return token


def main():
    basic = load_basic_b64()
    for label, base in [("LIVE", "https://api.lulu.com"), ("SANDBOX", "https://api.sandbox.lulu.com")]:
        try:
            req = urllib.request.Request(
                f"{base}/auth/realms/glasstree/protocol/openid-connect/token",
                data=urllib.parse.urlencode({"grant_type": "client_credentials"}).encode("utf-8"),
                method="POST",
                headers={
                    "Authorization": f"Basic {basic}",
                    "Content-Type": "application/x-www-form-urlencoded",
                },
            )
            with urllib.request.urlopen(req, timeout=20) as r:
                d = json.loads(r.read().decode("utf-8"))
            access = d.get("access_token")
            print(f"Lulu {label} OAuth OK: has_token={bool(access)}")

            calc_body = json.dumps(
                {
                    "line_items": [
                        {
                            "page_count": 24,
                            "pod_package_id": "0850X0850FCPREC080CW444MXX",
                            "quantity": 1,
                        }
                    ],
                    "shipping_address": {
                        "city": "Memphis",
                        "country_code": "US",
                        "postcode": "38103",
                        "state_code": "TN",
                        "street1": "100 Main St",
                    },
                    "shipping_option": "MAIL",
                }
            ).encode("utf-8")
            creq = urllib.request.Request(
                f"{base}/print-job-cost-calculations/",
                data=calc_body,
                method="POST",
                headers={
                    "Authorization": f"Bearer {access}",
                    "Content-Type": "application/json",
                },
            )
            with urllib.request.urlopen(creq, timeout=20) as cr:
                cd = json.loads(cr.read().decode("utf-8"))
            total = cd.get("total_cost_incl_tax")
            curr = cd.get("currency")
            item_cost = (cd.get("line_item_costs") or [{}])[0].get("total_cost_incl_tax")
            ship_cost = (cd.get("shipping_cost") or {}).get("total_cost_incl_tax")
            print(f"Lulu {label} 24p Hardcover Cost: total={total} {curr} (print={item_cost}, ship={ship_cost})")
        except urllib.error.HTTPError as e:
            err = e.read().decode("utf-8", errors="replace")[:240]
            print(f"Lulu {label} HTTP {e.code}: {err}")
        except Exception as ex:
            print(f"Lulu {label} ERR: {ex}")


if __name__ == "__main__":
    main()
