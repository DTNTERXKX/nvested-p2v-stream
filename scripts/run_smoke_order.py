"""Runs a 1-clip live CasualMemories end-to-end smoke test on http://localhost:3093."""
import json
import urllib.error
import urllib.request

BASE = "http://localhost:3093"


def req(method: str, path: str, payload: dict | None = None, timeout: int = 180) -> dict:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {"Content-Type": "application/json"} if data is not None else {}
    r = urllib.request.Request(BASE + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"{method} {path} HTTP {e.code}: {err[:500]}") from e


def main():
    # 1. Checkout unlock
    co = req("POST", "/api/checkout", {"planId": "story-mini-reel"})
    order_id = co["checkout"]["orderId"]
    plan_name = co["checkout"]["planName"]
    print(f"1. Checkout OK: orderId={order_id} ({plan_name})", flush=True)

    # 2. Pick existing family subject card
    state = req("GET", "/api/state")
    subjects = state.get("subjects") or []
    if not subjects:
        raise RuntimeError("No existing family subject cards found in /api/state")
    subject = subjects[0]
    print(
        f"2. Subject Card: {subject['id']} ({subject['name']}, photos={subject['photoCount']})",
        flush=True,
    )

    # 3. Generate hidden Character Sheet + 6 Santa Workshop scenes on Nano Banana 3
    shoot_res = req(
        "POST",
        "/api/shoots",
        {
            "orderId": order_id,
            "subjectCardId": subject["id"],
            "templateId": "story-visit-santa",
            "aspectRatio": "16:9",
            "animationStyle": "3d_animated",
        },
        timeout=300,
    )
    job = shoot_res["shoot"]
    job_id = job["id"]
    stills = job["candidateStills"]
    print(
        f"3. Nano Banana 3 Stills OK: jobId={job_id} | stills={len(stills)} | status={job['status']}",
        flush=True,
    )

    # 4. Approve 1 hero scene
    first_still_id = stills[0]["id"]
    app = req("POST", f"/api/shoots/{job_id}/approve", {"approvedStillIds": [first_still_id]})
    print(f"4. Approved 1 still: {first_still_id} | status={app['shoot']['status']}", flush=True)

    # 5. Submit 1x5s 720p clip to Higgsfield API HappyWan
    ren = req(
        "POST",
        f"/api/shoots/{job_id}/render",
        {
            "orderId": order_id,
            "audioTrack": "cinematic_bed.mp3",
        },
        timeout=120,
    )
    rjob = ren["shoot"]
    pending = rjob.get("pendingMotionJobs") or []
    req_ids = [p.get("providerJobId") for p in pending]
    print(
        f"5. Higgsfield HappyWan Submitted OK: jobId={job_id} | status={rjob['status']} | provider={rjob['provider']} | requestIds={req_ids}",
        flush=True,
    )

    # 6. Verify CasualMemories Keepsake Storybook PDF generation right away
    pdf_req = urllib.request.Request(BASE + f"/api/shoots/{job_id}/storybook", method="GET")
    with urllib.request.urlopen(pdf_req, timeout=60) as presp:
        pdf_bytes = presp.read()
        ctype = presp.headers.get("Content-Type", "")
        disp = presp.headers.get("Content-Disposition", "")
    print(
        f"6. Storybook PDF OK: size={len(pdf_bytes) // 1024} KB | type={ctype} | disp={disp} | header={pdf_bytes[:5].decode('ascii', errors='ignore')}",
        flush=True,
    )


if __name__ == "__main__":
    main()
