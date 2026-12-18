"""대시보드 서버(Flask)에 붙는 영상 제작 API. 모든 쓰기 요청은 X-Paper 헤더 + 같은 출처만 허용."""
import os, re, json, time, uuid, threading, traceback
from flask import Blueprint, request, jsonify, send_file, Response
from . import llm, store, script as scr, tts, render, trending

bp = Blueprint("vid", __name__)
JOBS = {}
JLOCK = threading.Lock()
RENDER_LOCK = threading.Lock()   # ffmpeg 는 한 번에 하나만 (서버 부담 방지)
MAX_UPLOAD = 8 * 1024 * 1024


def J(d, code=200):
    r = jsonify(d); r.status_code = code; r.headers["Cache-Control"] = "no-store"; return r


def guard():
    if request.headers.get("X-Paper") != "1": return J({"error": "허용되지 않은 요청"}, 403)
    org = request.headers.get("Origin")
    if org and org.split("://", 1)[-1] not in {request.host, request.headers.get("X-Forwarded-Host", "")}: return J({"error": "허용되지 않은 출처"}, 403)
    return None


def start(kind, fn, *a):
    jid = uuid.uuid4().hex[:12]
    job = {"id": jid, "kind": kind, "status": "run", "msgs": [], "result": None, "error": "", "t": time.time()}
    with JLOCK:
        for k in [k for k, v in JOBS.items() if time.time() - v["t"] > 7200]: JOBS.pop(k, None)
        JOBS[jid] = job

    def prog(m): job["msgs"].append(m); job["msgs"] = job["msgs"][-30:]

    def run():
        try: job["result"] = fn(prog, *a); job["status"] = "done"
        except Exception as e:
            job["status"] = "error"; job["error"] = llm._clean(e) or e.__class__.__name__
            print("[vid]", kind, traceback.format_exc()[-600:], flush=True)
    threading.Thread(target=run, daemon=True).start()
    return jid


@bp.route("/api/video/status")
def status():
    av = llm.available()
    return J({"providers": [{"id": p, "name": llm.LABEL[p], "model": llm.model_of(p)} for p in av], "youtube": bool(os.environ.get("YOUTUBE_API_KEY")),
              "tools": render.check(), "voices": [{"id": v, "name": n} for v, n in tts.VOICES], "cats": trending.CATS, "tones": scr.TONES, "projects": store.listing()})


@bp.route("/api/video/job")
def job():
    j = JOBS.get(request.args.get("id", ""))
    if not j: return J({"error": "작업을 찾을 수 없습니다"}, 404)
    return J({k: j[k] for k in ("id", "kind", "status", "msgs", "result", "error")})


@bp.route("/api/video/trending", methods=["POST"])
def trend():
    g = guard()
    if g: return g
    b = request.get_json(silent=True) or {}
    cat = b.get("cat") if b.get("cat") in trending.CATS else "stock"
    return J({"job": start("trending", lambda prog: trending.run(cat, b.get("days", 1), b.get("provider") or None, prog))})


@bp.route("/api/video/project", methods=["POST"])
def project_new():
    g = guard()
    if g: return g
    b = request.get_json(silent=True) or {}
    topic = str(b.get("topic") or "").strip()
    if not topic: return J({"error": "주제를 입력해 주세요"}, 400)
    inp = {"person": str(b.get("person") or "")[:80], "topic": topic[:200], "format": "long" if b.get("format") == "long" else "short",
           "length_sec": max(20, min(900, int(b.get("length_sec") or 60))), "audience": str(b.get("audience") or "")[:60], "tone": b.get("tone") if b.get("tone") in scr.TONES else "storyteller",
           "refs": str(b.get("refs") or "")[:4000], "must": str(b.get("must") or "")[:500], "avoid": str(b.get("avoid") or "")[:500], "provider": b.get("provider") or ""}
    return J(store.new(inp))


@bp.route("/api/video/project/<pid>")
def project_get(pid):
    try: return J(store.load(pid))
    except ValueError as e: return J({"error": str(e)}, 404)


@bp.route("/api/video/script", methods=["POST"])
def script_make():
    g = guard()
    if g: return g
    pid = (request.get_json(silent=True) or {}).get("pid", "")
    try: p = store.load(pid)
    except ValueError as e: return J({"error": str(e)}, 404)

    def go(prog):
        prog("AI가 검색하고 대본을 쓰는 중 (1~2분)")
        inp = dict(p["inputs"]); inp["speed"] = p["voice"]["speed"]
        sc, src, used = scr.make_script(inp, p["inputs"].get("provider") or None)
        p2 = store.load(pid); p2["script"] = sc; p2["sources"] = src; p2["ai"] = used; p2["audio"] = {}; store.save(p2)
        return {"pid": pid}
    return J({"job": start("script", go)})


@bp.route("/api/video/script/save", methods=["POST"])
def script_save():
    g = guard()
    if g: return g
    b = request.get_json(silent=True) or {}
    try:
        p = store.load(b.get("pid", ""))
        new = scr.normalize(b.get("script") or {})
        old = {sc["id"]: sc["narration"] for sc in scr.all_scenes(p["script"] or {"sections": []})}
        if len(scr.all_scenes(new)) != len(old):   # 장면 수가 바뀌면 번호가 밀리므로 음성·배경·이미지를 모두 초기화
            p["audio"] = {}; p["bg"] = {}
            for ext in ("jpg", "png"):
                for f in __import__("glob").glob(store.path(p["id"], "assets", "*." + ext)): os.remove(f)
        for sc in scr.all_scenes(new):   # 대본이 바뀐 장면은 음성을 다시 만들어야 함
            if old.get(sc["id"]) != sc["narration"]: p["audio"].pop(sc["id"], None)
        p["script"] = new; store.save(p)
        return J({"ok": True})
    except (ValueError, RuntimeError) as e: return J({"error": str(e)}, 400)


@bp.route("/api/video/scene/rewrite", methods=["POST"])
def scene_rewrite():
    g = guard()
    if g: return g
    b = request.get_json(silent=True) or {}
    try:
        p = store.load(b.get("pid", ""))
        sc = next((x for x in scr.all_scenes(p["script"]) if x["id"] == b.get("sid")), None)
        if not sc: return J({"error": "장면을 찾을 수 없습니다"}, 404)
    except ValueError as e: return J({"error": str(e)}, 404)
    return J({"job": start("rewrite", lambda prog: scr.rewrite_scene(sc, str(b.get("instruction") or "")[:200], p["inputs"]["topic"], p["inputs"].get("provider") or None))})


@bp.route("/api/video/tts", methods=["POST"])
def tts_make():
    g = guard()
    if g: return g
    b = request.get_json(silent=True) or {}
    try:
        p = store.load(b.get("pid", ""))
        if not p["script"]: return J({"error": "대본이 없습니다"}, 400)
    except ValueError as e: return J({"error": str(e)}, 404)
    voice = b.get("voice") if b.get("voice") in [v for v, _ in tts.VOICES] else p["voice"]["name"]
    speed = max(1.0, min(2.0, float(b.get("speed") or p["voice"]["speed"])))
    only = b.get("sid") if store.SID.match(str(b.get("sid") or "")) else None
    missing = bool(b.get("missing"))

    def go(prog):
        q = store.load(p["id"])
        if (q["voice"]["name"], q["voice"]["speed"]) != (voice, speed): q["audio"] = {} if not only else q["audio"]
        q["voice"] = {"name": voice, "speed": speed}
        scenes = scr.all_scenes(q["script"]); n = 0
        for i, sc in enumerate(scenes):
            if only and sc["id"] != only: continue
            if missing and sc["id"] in q["audio"]: continue
            prog("음성 생성 %d/%d" % (i + 1, len(scenes)))
            mp3 = store.path(q["id"], "audio", sc["id"] + ".mp3")
            d = tts.synth(sc["narration"], mp3, voice, speed)
            wav = store.path(q["id"], "out", "wav", sc["id"] + ".wav")
            if os.path.isfile(wav): os.remove(wav)
            q["audio"][sc["id"]] = {"dur": round(d, 2)}; store.save(q); n += 1
        return {"made": n}
    return J({"job": start("tts", go)})


@bp.route("/api/video/audio")
def audio():
    try:
        pid, sid = request.args.get("pid", ""), request.args.get("sid", "")
        if not store.SID.match(sid): return J({"error": "잘못된 장면"}, 400)
        f = store.path(pid, "audio", sid + ".mp3")
        if not os.path.isfile(f): return J({"error": "음성 없음"}, 404)
        return send_file(f, mimetype="audio/mpeg")
    except ValueError as e: return J({"error": str(e)}, 400)


@bp.route("/api/video/bg", methods=["POST"])
def bg_set():
    g = guard()
    if g: return g
    b = request.get_json(silent=True) or {}
    try:
        p = store.load(b.get("pid", ""))
        sid = b.get("sid", "")
        if not store.SID.match(sid): return J({"error": "잘못된 장면"}, 400)
        theme = b.get("theme")
        if theme in render.THEMES: p["bg"].setdefault(sid, {})["theme"] = theme
        if b.get("clear_image"):
            for ext in ("jpg", "png"):
                f = store.path(p["id"], "assets", sid + "." + ext)
                if os.path.isfile(f): os.remove(f)
        store.save(p); return J({"ok": True})
    except ValueError as e: return J({"error": str(e)}, 400)


@bp.route("/api/video/upload", methods=["POST"])
def upload():
    g = guard()
    if g: return g
    from PIL import Image
    try:
        pid, sid = request.args.get("pid", ""), request.args.get("sid", "")
        store.load(pid)
        if not store.SID.match(sid): return J({"error": "잘못된 장면"}, 400)
        data = request.get_data(cache=False)
        if not data or len(data) > MAX_UPLOAD: return J({"error": "이미지는 8MB 이하만 올릴 수 있습니다"}, 400)
        import io
        im = Image.open(io.BytesIO(data)); im.load(); im = im.convert("RGB")
        im.thumbnail((2400, 2400))
        for ext in ("jpg", "png"):
            f = store.path(pid, "assets", sid + "." + ext)
            if os.path.isfile(f): os.remove(f)
        im.save(store.path(pid, "assets", sid + ".jpg"), quality=90)
        return J({"ok": True})
    except ValueError as e: return J({"error": str(e)}, 400)
    except Exception: return J({"error": "이미지를 읽지 못했습니다"}, 400)


@bp.route("/api/video/asset")
def asset():
    try:
        pid, sid = request.args.get("pid", ""), request.args.get("sid", "")
        if not store.SID.match(sid): return J({"error": "x"}, 400)
        f = store.path(pid, "assets", sid + ".jpg")
        return send_file(f, mimetype="image/jpeg") if os.path.isfile(f) else J({"error": "없음"}, 404)
    except ValueError: return J({"error": "x"}, 400)


@bp.route("/api/video/render", methods=["POST"])
def render_make():
    g = guard()
    if g: return g
    b = request.get_json(silent=True) or {}
    try: p = store.load(b.get("pid", ""))
    except ValueError as e: return J({"error": str(e)}, 404)
    want_video = b.get("video", True)

    def go(prog):
        with RENDER_LOCK:
            q = store.load(p["id"]); res = {}
            if want_video:
                out, total = render.render_video(q, prog); res["seconds"] = round(total, 1)
            prog("캡컷용 ZIP 만드는 중"); render.make_zip(q)
            q["outputs"] = {"zip": True, "mp4": bool(want_video), "at": time.strftime("%Y-%m-%d %H:%M")}; store.save(q)
            return res
    return J({"job": start("render", go)})


@bp.route("/api/video/download")
def download():
    try:
        pid, kind = request.args.get("pid", ""), request.args.get("kind", "")
        name = {"zip": "capcut_package.zip", "mp4": "video.mp4", "srt": "subtitles.srt", "txt": "script.txt"}.get(kind)
        if not name: return J({"error": "x"}, 400)
        f = store.path(pid, "out", name)
        if not os.path.isfile(f): return J({"error": "아직 만들어지지 않았습니다"}, 404)
        return send_file(f, as_attachment=request.args.get("inline") != "1", download_name="video_%s_%s" % (pid, name))
    except ValueError: return J({"error": "x"}, 400)
