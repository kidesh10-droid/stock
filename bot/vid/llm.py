"""Gemini / OpenAI / Anthropic 중 .env 에 키가 있는 곳을 골라 호출. 웹 검색 연동 지원.
키는 헤더로만 보내고, 오류 메시지에는 키가 섞이지 않게 걸러서 올립니다."""
import os, re, json, time, threading, datetime
import requests

ENV_KEYS = {"gemini": "GEMINI_API_KEY", "openai": "OPENAI_API_KEY", "anthropic": "ANTHROPIC_API_KEY"}
LABEL = {"gemini": "Gemini", "openai": "OpenAI(GPT)", "anthropic": "Claude"}
# 모델명은 계정/시기에 따라 다를 수 있어 .env 로 바꿀 수 있게 했습니다 (GEMINI_MODEL 등).
DEFAULT_MODEL = {"gemini": "gemini-2.5-flash", "openai": "gpt-5", "anthropic": "claude-sonnet-5-5"}
ORDER = ["gemini", "anthropic", "openai"]
TIMEOUT = 150

_lock = threading.Lock()
_calls = {"day": "", "n": 0}
MAX_PER_DAY = int(os.environ.get("VID_MAX_LLM_PER_DAY") or 80)


def available():
    return [p for p in ORDER if os.environ.get(ENV_KEYS[p])]


def model_of(p):
    return os.environ.get(p.upper() + "_MODEL") or DEFAULT_MODEL[p]


def pick(provider=None):
    av = available()
    if provider and provider in av:
        return provider
    want = os.environ.get("VID_PROVIDER")
    if want in av:
        return want
    if not av:
        raise RuntimeError("AI 키가 없습니다. 서버에서 python key_setup.py 로 키를 넣어 주세요.")
    return av[0]


def _count():
    with _lock:
        today = datetime.date.today().isoformat()
        if _calls["day"] != today:
            _calls["day"] = today; _calls["n"] = 0
        if _calls["n"] >= MAX_PER_DAY:
            raise RuntimeError("오늘 AI 호출 한도(%d회)에 도달했습니다. VID_MAX_LLM_PER_DAY 로 조절할 수 있습니다." % MAX_PER_DAY)
        _calls["n"] += 1


def _clean(msg):
    msg = str(msg)
    for k in ENV_KEYS.values():
        v = os.environ.get(k)
        if v: msg = msg.replace(v, "***")
    return re.sub(r"(key=|Bearer )[A-Za-z0-9_\-]{12,}", r"\1***", msg)[:300]


def _post(url, headers, body):
    last = None
    for i in range(3):
        try:
            r = requests.post(url, headers=headers, json=body, timeout=TIMEOUT)
        except Exception as e:
            last = _clean(e); time.sleep(2); continue
        if r.status_code in (429, 500, 502, 503, 529):
            last = "HTTP %d %s" % (r.status_code, _clean(r.text)[:160]); time.sleep(3 + 3 * i)
            if r.status_code == 429 and ("quota" in r.text.lower() or "billing" in r.text.lower()):
                break  # 한도 초과는 재시도해도 소용없음
            continue
        if r.status_code >= 400:
            raise RuntimeError("AI 오류 HTTP %d: %s" % (r.status_code, _clean(r.text)[:240]))
        return r.json()
    raise RuntimeError("AI 호출 실패: %s" % last)


def _gemini(system, prompt, search):
    body = {"contents": [{"role": "user", "parts": [{"text": prompt}]}], "generationConfig": {"temperature": 0.7}}
    if system: body["systemInstruction"] = {"parts": [{"text": system}]}
    if search: body["tools"] = [{"google_search": {}}]
    d = _post("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % model_of("gemini"),
              {"x-goog-api-key": os.environ["GEMINI_API_KEY"], "content-type": "application/json"}, body)
    c = (d.get("candidates") or [{}])[0]
    text = "".join(p.get("text", "") for p in (c.get("content") or {}).get("parts", []))
    src = []
    for g in (c.get("groundingMetadata") or {}).get("groundingChunks", []):
        w = g.get("web") or {}
        if w.get("uri"): src.append({"title": w.get("title", ""), "url": w["uri"]})
    if not text.strip():
        raise RuntimeError("Gemini 응답이 비었습니다 (%s)" % (c.get("finishReason") or d.get("promptFeedback") or "원인 불명"))
    return text, src


def _openai(system, prompt, search):
    body = {"model": model_of("openai"), "input": prompt}
    if system: body["instructions"] = system
    if search: body["tools"] = [{"type": "web_search"}]
    d = _post("https://api.openai.com/v1/responses", {"Authorization": "Bearer " + os.environ["OPENAI_API_KEY"], "content-type": "application/json"}, body)
    text = d.get("output_text") or ""
    src = []
    for it in d.get("output") or []:
        if it.get("type") == "message":
            for c in it.get("content") or []:
                if not d.get("output_text") and c.get("type") == "output_text": text += c.get("text", "")
                for a in c.get("annotations") or []:
                    if a.get("type") == "url_citation" and a.get("url"): src.append({"title": a.get("title", ""), "url": a["url"]})
    if not text.strip(): raise RuntimeError("OpenAI 응답이 비었습니다")
    return text, src


def _anthropic(system, prompt, search):
    body = {"model": model_of("anthropic"), "max_tokens": 8000, "messages": [{"role": "user", "content": prompt}]}
    if system: body["system"] = system
    if search: body["tools"] = [{"type": "web_search_20250305", "name": "web_search", "max_uses": 6}]
    d = _post("https://api.anthropic.com/v1/messages", {"x-api-key": os.environ["ANTHROPIC_API_KEY"], "anthropic-version": "2023-06-01", "content-type": "application/json"}, body)
    text = ""; src = []
    for b in d.get("content") or []:
        if b.get("type") == "text":
            text += b.get("text", "")
            for c in b.get("citations") or []:
                if c.get("url"): src.append({"title": c.get("title", ""), "url": c["url"]})
    if not text.strip(): raise RuntimeError("Claude 응답이 비었습니다")
    return text, src


def ask(prompt, system=None, search=False, provider=None):
    """반환: (텍스트, [{title,url}], 사용한 AI 이름)"""
    p = pick(provider)
    _count()
    fn = {"gemini": _gemini, "openai": _openai, "anthropic": _anthropic}[p]
    text, src = fn(system, prompt, search)
    seen = set(); out = []
    for s in src:
        if s["url"] not in seen: seen.add(s["url"]); out.append(s)
    return text, out[:12], p


def parse_json(text):
    """응답에서 JSON 덩어리를 꺼냅니다 (코드펜스·앞뒤 설명 허용)."""
    t = text.strip()
    m = re.search(r"```(?:json)?\s*(.*?)```", t, re.S)
    if m: t = m.group(1).strip()
    pairs = sorted((p for p in (("{", "}"), ("[", "]")) if t.find(p[0]) != -1), key=lambda p: t.find(p[0]))  # 먼저 시작하는 괄호부터
    for a, b in pairs:
        i, j = t.find(a), t.rfind(b)
        if i != -1 and j > i:
            try: return json.loads(t[i:j + 1])
            except Exception: pass
    raise RuntimeError("AI 응답을 JSON으로 읽지 못했습니다. 다시 시도해 주세요.")
