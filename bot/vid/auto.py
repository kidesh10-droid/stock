"""매일 자동 제작: 주제 고르기 → 대본 → 팩트체크 → 음성 → 스톡 소재 → 영상 → '검수 대기'.
  cd ~/bot && venv/bin/python -m vid.auto --make        (크론용: 설정의 하루 편수만큼)
  cd ~/bot && venv/bin/python -m vid.auto --make 2      (지금 2편)
검수 화면에서 승인한 것만 다음 단계(업로드)로 넘어갑니다."""
import os, sys, json, time, datetime, random, traceback
from . import llm, store, script as scr, tts, render, stock

CFG = os.path.join(store.ROOT, "auto.json")
LOG = os.path.join(store.ROOT, "auto.log")
DEFAULT = {"enabled": False, "per_day": 1, "hint": "", "fmt": "short", "length_sec": 45, "tone": "storyteller", "speed": 1.2}
STATUS = {"review": "검수 대기", "hold": "팩트 확인 필요", "approved": "승인(업로드 대기)", "rejected": "거절", "failed": "실패", "uploaded": "업로드 완료"}


def settings():
    try: c = json.load(open(CFG, encoding="utf-8"))
    except Exception: c = {}
    d = dict(DEFAULT); d.update({k: c[k] for k in DEFAULT if k in c}); return d


def save_settings(new):
    c = settings()
    c["enabled"] = bool(new.get("enabled", c["enabled"]))
    c["per_day"] = max(1, min(5, int(new.get("per_day", c["per_day"]))))
    c["hint"] = str(new.get("hint", c["hint"]))[:200]
    c["fmt"] = "long" if new.get("fmt") == "long" else "short"
    c["length_sec"] = max(20, min(600, int(new.get("length_sec", c["length_sec"]))))
    c["tone"] = new.get("tone") if new.get("tone") in scr.TONES else c["tone"]
    os.makedirs(store.ROOT, exist_ok=True); json.dump(c, open(CFG, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return c


def log(m):
    line = "%s %s" % (time.strftime("%Y-%m-%d %H:%M:%S"), m); print(line, flush=True)
    os.makedirs(store.ROOT, exist_ok=True); open(LOG, "a", encoding="utf-8").write(line + "\n")


def autos(n=200):
    out = []
    for it in store.listing(n):
        try:
            p = store.load(it["id"])
            if p.get("auto"): out.append(p)
        except Exception: pass
    return out


def pick_topics(n, hint="", avoid=()):
    av = "\n".join("- " + a for a in list(avoid)[:80]) or "(없음)"
    prompt = f"""한국어 유튜브 쇼츠용 '잡학·상식·정보' 주제를 {n}개 제안하세요.
조건: 사실 확인이 가능한 주제만. 정치·종교·특정 개인 비방·의학적 조언·투자 추천은 제외. 한 줄로 궁금증을 자극하되 낚시성 과장은 금지.
이미 다룬 주제(비슷한 것도 피하기):
{av}
{('방향 힌트: ' + hint) if hint else ''}
JSON 배열만 출력: [{{"topic":"주제 한 줄","angle":"어떤 관점으로 풀지 한 줄"}}]"""
    text, _, _ = llm.ask(prompt, "당신은 한국어 교양 쇼츠 기획자입니다. JSON만 출력합니다.", search=False)
    arr = llm.parse_json(text)
    if isinstance(arr, dict): arr = arr.get("topics") or [arr]
    return [{"topic": str(a.get("topic") or "").strip(), "angle": str(a.get("angle") or "").strip()} for a in arr if isinstance(a, dict) and a.get("topic")][:n]


def verify(sc):
    """대본의 사실을 검색으로 다시 확인. 반환: (verdict, issues, 수정된 narration dict)"""
    lines = []
    for s in scr.all_scenes(sc): lines.append("%s: %s" % (s["id"], s["narration"]))
    prompt = f"""아래는 유튜브 쇼츠 대본입니다. 검색으로 각 문장의 사실(숫자·날짜·고유명사·인과관계)을 확인하세요.
{chr(10).join(lines)}

틀렸거나 확인할 수 없는 부분이 있으면 그 장면의 narration 을 사실에 맞게 같은 길이로 고쳐 fixes 에 넣으세요. 고칠 수 없을 만큼 근거가 약하면 verdict 를 "bad" 로 합니다.
JSON 한 덩어리만: {{"verdict":"ok|fixed|bad","issues":["문제 설명"],"fixes":{{"s01":"고친 문장"}}}}"""
    text, _, _ = llm.ask(prompt, "당신은 꼼꼼한 팩트체커입니다. 확인되지 않은 것은 통과시키지 않습니다. JSON만 출력합니다.", search=True)
    r = llm.parse_json(text)
    v = r.get("verdict") if r.get("verdict") in ("ok", "fixed", "bad") else "bad"
    fixes = {k: str(x) for k, x in (r.get("fixes") or {}).items() if isinstance(x, str) and x.strip()}
    return v, [str(i)[:200] for i in (r.get("issues") or [])][:6], fixes


def make_one(topic, angle="", cfg=None, prog=print):
    cfg = cfg or settings()
    inp = {"person": "", "topic": topic, "format": cfg["fmt"], "length_sec": cfg["length_sec"], "audience": "일반", "tone": cfg["tone"],
           "refs": ("관점: " + angle) if angle else "", "must": "", "avoid": "정치·종교·투자 추천·의학적 단정", "provider": ""}
    p = store.new(inp)
    pid = p["id"]
    voices = [v[0] for v in tts.VOICES]
    p["voice"] = {"name": voices[int(pid[:4], 16) % len(voices)], "speed": cfg["speed"]}
    p["auto"] = {"status": "failed", "topic": topic, "made": time.strftime("%Y-%m-%d %H:%M:%S"), "verdict": "", "issues": [], "credits": []}
    store.save(p)
    try:
        prog("대본")
        sc, src, used = scr.make_script(dict(inp, speed=cfg["speed"]), None)
        prog("팩트체크")
        v, issues, fixes = verify(sc)
        for s in scr.all_scenes(sc):
            if s["id"] in fixes: s["narration"] = fixes[s["id"]]
        p = store.load(pid); p["script"] = sc; p["sources"] = src; p["ai"] = used; p["auto"].update({"verdict": v, "issues": issues}); store.save(p)
        prog("음성")
        for s in scr.all_scenes(sc):
            mp3 = store.path(pid, "audio", s["id"] + ".mp3")
            dur = tts.synth(s["narration"], mp3, p["voice"]["name"], p["voice"]["speed"])
            p = store.load(pid); p["audio"][s["id"]] = {"dur": dur}; store.save(p)
        prog("소재")
        used_ids = set(); credits = []
        for i, s in enumerate(scr.all_scenes(sc)):
            try:
                r = stock.fetch(pid, s["id"], s.get("stock"), cfg["fmt"], "video" if i % 3 else "photo", used_ids)
                if r: credits.append("%s: %s" % (s["id"], r["credit"]))
            except Exception as e: log("소재 실패 %s %s" % (s["id"], llm._clean(e)))
        prog("영상")
        p = store.load(pid); out, total = render.render_video(p); render.make_zip(p)
        p = store.load(pid); p["outputs"] = {"zip": True, "mp4": True, "at": time.strftime("%Y-%m-%d %H:%M")}
        p["auto"].update({"status": "hold" if v == "bad" else "review", "credits": credits, "seconds": round(total, 1)}); store.save(p)
        log("완료 %s %s [%s]" % (pid, topic, p["auto"]["status"]))
        return pid
    except Exception as e:
        p = store.load(pid); p["auto"].update({"status": "failed", "error": llm._clean(e)[:300]}); store.save(p)
        log("실패 %s %s: %s" % (pid, topic, llm._clean(e)[:200])); return None


def make_batch(n, cfg=None, prog=print):
    cfg = cfg or settings()
    avoid = [a["auto"]["topic"] for a in autos()]
    topics = pick_topics(n, cfg["hint"], avoid)
    done = []
    for t in topics:
        pid = make_one(t["topic"], t["angle"], cfg, prog)
        if pid: done.append(pid)
    return done


def main(argv):
    try:
        from dotenv import load_dotenv
        load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))
    except Exception: pass
    if "--make" in argv:
        i = argv.index("--make"); n = None
        if i + 1 < len(argv) and argv[i + 1].isdigit(): n = int(argv[i + 1])
        cfg = settings()
        if n is None:
            if not cfg["enabled"]: print("자동 제작이 꺼져 있습니다 (대시보드 > 영상 만들기 > 자동 제작에서 켜세요)"); return
            today = datetime.date.today().isoformat()
            have = sum(1 for a in autos() if a["auto"].get("made", "").startswith(today))
            n = max(0, cfg["per_day"] - have)
            if not n: print("오늘 분량 완료"); return
        try:
            ids = make_batch(n, cfg)
            try:
                import notify; notify.send("🎬 쇼츠 %d편 제작 완료 — 대시보드 영상 만들기 > 자동 제작에서 검수해 주세요" % len(ids) if ids else "🎬 쇼츠 자동 제작 실패 — 로그 확인 (auto.log)")
            except Exception: pass
        except Exception: log("배치 실패: " + traceback.format_exc()[-300:])
    else: print(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
