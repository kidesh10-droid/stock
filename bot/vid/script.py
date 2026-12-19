"""리서치 + 대본. 최신 사실은 검색으로 확인하고, 장면마다 근거를 붙입니다."""
import datetime
from . import llm

TONES = {"storyteller": "스토리텔링 유튜버 (친근하고 몰입감 있게)", "doc": "차분하고 또렷한 다큐멘터리 내레이션", "news": "뉴스 앵커처럼 간결하고 정확하게",
         "friend": "친구에게 설명하듯 편하게", "expert": "전문가가 쉽게 풀어 주는 해설"}
CHARS_PER_SEC = 4.6  # 한국어 TTS 기본 속도 기준 초당 글자 수(공백 포함, 대략)

SYSTEM = ("당신은 한국어 유튜브 영상 대본 작가입니다. 반드시 검색으로 최신 사실을 확인하고, 확인되지 않은 소문·추측·사생활은 쓰지 않습니다. "
          "특정 인물이 나오면 공개된 사실과 출처가 있는 내용만 다루고, 비방·단정·자극적 낚시 표현을 피합니다. 출력은 지정한 JSON 한 덩어리만 냅니다.")


def target_chars(length_sec, speed):
    return int(length_sec * CHARS_PER_SEC * float(speed or 1))


def make_script(inp, provider=None):
    today = datetime.date.today().isoformat()
    fmt = "숏폼(세로 9:16)" if inp.get("format", "short") == "short" else "롱폼(가로 16:9)"
    length = int(inp.get("length_sec") or 60)
    speed = float(inp.get("speed") or 1.25)
    tc = target_chars(length, speed)
    n_sec = 3 if length <= 90 else max(4, min(8, length // 60 + 2))
    prompt = f"""오늘은 {today}입니다. 아래 조건으로 유튜브 영상 대본을 작성하세요.
- 인물/대상: {inp.get('person') or '(없음)'}
- 주제: {inp.get('topic')}
- 형식: {fmt}, 목표 길이 {length}초 (내레이션 전체 약 {tc}자)
- 시청자: {inp.get('audience') or '일반'}
- 톤: {TONES.get(inp.get('tone'), TONES['storyteller'])}
- 참고 자료/메모: {inp.get('refs') or '없음'}
- 꼭 포함: {inp.get('must') or '없음'}
- 제외: {inp.get('avoid') or '없음'}

규칙:
1. 구성은 오프닝 → 본론 {n_sec - 2}개 이상 → 마무리, 섹션 약 {n_sec}개. 첫 장면은 시청자가 멈추게 하는 한 문장.
2. 장면(scene)마다 narration(읽을 문장, 1~3문장), visual(그 장면에 깔 화면 지시: 어떤 자료화면/문구/그래픽), on_screen(화면에 크게 보일 짧은 문구 20자 이내, 없으면 빈 문자열), source(근거 출처 이름, 없으면 빈 문자열), stock(그 장면에 어울리는 무료 스톡영상 검색어, 영어 2~4단어, 구체적인 사물·장소·동작, 예: "ocean waves sunset")를 씁니다.
3. 숫자·날짜·고유명사는 검색으로 확인된 것만 씁니다. 불확실하면 쓰지 말고 facts 에서 빼세요.
4. 전체 narration 글자 수를 {tc}자 안팎(±15%)으로 맞춥니다.
5. facts 는 대본이 의존하는 최신 확인 사항 3~6개 (text, date: 사건 시점 'YYYY-MM' 또는 빈 문자열, source).

JSON 형식:
{{"title":"영상 제목(40자 이내)","facts":[{{"text":"","date":"","source":""}}],"sections":[{{"title":"섹션명","scenes":[{{"narration":"","visual":"","on_screen":"","source":"","stock":""}}]}}]}}"""
    text, src, used = llm.ask(prompt, SYSTEM, search=True, provider=provider)
    data = llm.parse_json(text)
    return normalize(data), src, used


def normalize(d):
    d = d if isinstance(d, dict) else {}
    secs = []
    n = 0
    for s in d.get("sections") or []:
        scenes = []
        for sc in s.get("scenes") or []:
            nar = str(sc.get("narration") or "").strip()
            if not nar: continue
            n += 1
            scenes.append({"id": "s%02d" % n, "narration": nar, "visual": str(sc.get("visual") or ""), "on_screen": str(sc.get("on_screen") or "")[:40], "source": str(sc.get("source") or ""), "stock": str(sc.get("stock") or "")[:60]})
        if scenes: secs.append({"title": str(s.get("title") or ""), "scenes": scenes})
    if not secs: raise RuntimeError("대본이 비어 있습니다. 다시 생성해 주세요.")
    facts = [{"text": str(f.get("text") or ""), "date": str(f.get("date") or ""), "source": str(f.get("source") or "")} for f in (d.get("facts") or []) if isinstance(f, dict)]
    return {"title": str(d.get("title") or "")[:80], "facts": facts, "sections": secs}


def rewrite_scene(scene, instruction, topic, provider=None):
    prompt = f"""영상 주제: {topic}
기존 장면: {scene.get('narration')}
수정 요청: {instruction or '더 자연스럽고 간결하게 다시 쓰기'}
같은 길이(±20%)로 다시 쓰세요. 사실이 필요하면 검색으로 확인하고, 불확실한 건 쓰지 마세요.
JSON 한 덩어리만: {{"narration":"","visual":"","on_screen":"","source":""}}"""
    text, src, used = llm.ask(prompt, SYSTEM, search=True, provider=provider)
    r = llm.parse_json(text)
    return {"narration": str(r.get("narration") or scene.get("narration")), "visual": str(r.get("visual") or scene.get("visual") or ""),
            "on_screen": str(r.get("on_screen") or "")[:40], "source": str(r.get("source") or "")}


def all_scenes(script):
    return [sc for s in script.get("sections", []) for sc in s.get("scenes", [])]


def est_seconds(script, speed=1.25):
    ch = sum(len(sc["narration"]) for sc in all_scenes(script))
    return ch / (CHARS_PER_SEC * float(speed or 1))
