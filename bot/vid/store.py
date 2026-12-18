"""프로젝트 저장소: ~/bot/data/vid/<id>/ 아래에 파일로 보관."""
import os, re, json, time, secrets, shutil

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "vid")
PID = re.compile(r"^[a-f0-9]{10}$")
SID = re.compile(r"^s\d{2,3}$")


def pdir(pid):
    if not PID.match(pid or ""): raise ValueError("잘못된 프로젝트 번호")
    return os.path.join(ROOT, pid)


def new(inputs):
    pid = secrets.token_hex(5)
    d = pdir(pid)
    for sub in ("audio", "assets", "out"): os.makedirs(os.path.join(d, sub), exist_ok=True)
    p = {"id": pid, "created": time.strftime("%Y-%m-%d %H:%M:%S"), "inputs": inputs, "script": None, "sources": [], "ai": "", "voice": {"name": "ko-KR-SunHiNeural", "speed": 1.25},
         "audio": {}, "bg": {}, "outputs": {}}
    save(p)
    return p


def load(pid):
    try: return json.load(open(os.path.join(pdir(pid), "project.json"), encoding="utf-8"))
    except FileNotFoundError: raise ValueError("프로젝트를 찾을 수 없습니다")


def save(p):
    d = pdir(p["id"]); tmp = os.path.join(d, "project.json.tmp")
    json.dump(p, open(tmp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    os.replace(tmp, os.path.join(d, "project.json"))


def listing(n=30):
    out = []
    try:
        for pid in os.listdir(ROOT):
            if PID.match(pid):
                try:
                    p = load(pid); out.append({"id": pid, "created": p["created"], "title": (p.get("script") or {}).get("title") or (p["inputs"].get("topic") or "")[:40]})
                except Exception: pass
    except FileNotFoundError: pass
    return sorted(out, key=lambda x: x["created"], reverse=True)[:n]


def path(pid, *parts):
    return os.path.join(pdir(pid), *parts)
