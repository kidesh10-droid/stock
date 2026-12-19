"""Pexels(무료·저작권 걱정 없는 사진/영상)에서 장면별 소재를 받아옵니다. PEXELS_API_KEY 가 없으면 건너뜁니다."""
import os, random, re, requests
from . import store

API = "https://api.pexels.com"
TIMEOUT = 25


def enabled():
    return bool(os.environ.get("PEXELS_API_KEY"))


def _get(url, params):
    r = requests.get(url, params=params, headers={"Authorization": os.environ["PEXELS_API_KEY"], "User-Agent": "vid-maker"}, timeout=TIMEOUT)
    if r.status_code == 429: raise RuntimeError("Pexels 호출 한도 초과")
    if r.status_code >= 400: raise RuntimeError("Pexels 오류 HTTP %d" % r.status_code)
    return r.json()


def _dl(url, out, limit=40 * 1024 * 1024):
    n = 0
    with requests.get(url, stream=True, timeout=60) as r:
        r.raise_for_status()
        with open(out + ".part", "wb") as f:
            for ch in r.iter_content(1 << 16):
                n += len(ch)
                if n > limit: raise RuntimeError("소재 용량 초과")
                f.write(ch)
    os.replace(out + ".part", out)


def clean_query(q):
    q = re.sub(r"[^A-Za-z0-9 ]+", " ", q or "").strip()
    return " ".join(q.split()[:5])


def fetch(pid, sid, query, fmt="short", prefer="video", used=None):
    """장면 하나의 소재를 받아 assets/<sid>.mp4 또는 .jpg 로 저장. 반환: {'kind','credit'} 또는 None."""
    if not enabled(): return None
    q = clean_query(query)
    if not q: return None
    used = used if used is not None else set()
    ori = "portrait" if fmt == "short" else "landscape"
    for ext in ("mp4", "jpg", "png"):
        f = store.path(pid, "assets", sid + "." + ext)
        if os.path.isfile(f): os.remove(f)
    order = ["video", "photo"] if prefer == "video" else ["photo", "video"]
    for kind in order:
        try:
            if kind == "video":
                d = _get(API + "/videos/search", {"query": q, "orientation": ori, "per_page": 12, "size": "medium"})
                vids = [v for v in d.get("videos", []) if v["id"] not in used and 3 <= (v.get("duration") or 0) <= 60]
                random.shuffle(vids)
                for v in vids:
                    files = [x for x in v.get("video_files", []) if x.get("file_type") == "video/mp4" and 540 <= (x.get("width") or 0) <= 1920]
                    if not files: continue
                    files.sort(key=lambda x: abs((x.get("width") or 0) - (1080 if fmt == "short" else 1920)))
                    _dl(files[0]["link"], store.path(pid, "assets", sid + ".mp4")); used.add(v["id"])
                    return {"kind": "video", "credit": "Pexels · %s · %s" % (v.get("user", {}).get("name", ""), v.get("url", ""))}
            else:
                d = _get(API + "/v1/search", {"query": q, "orientation": ori, "per_page": 15})
                ph = [x for x in d.get("photos", []) if x["id"] not in used]
                random.shuffle(ph)
                for x in ph:
                    _dl(x["src"].get("portrait" if fmt == "short" else "landscape") or x["src"]["large"], store.path(pid, "assets", sid + ".jpg")); used.add(x["id"])
                    return {"kind": "photo", "credit": "Pexels · %s · %s" % (x.get("photographer", ""), x.get("url", ""))}
        except RuntimeError: raise
        except Exception: continue
    return None
