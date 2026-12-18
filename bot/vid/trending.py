"""화제 주제 찾기: AI(검색 연동)가 후보를 고르고, 유튜브 데이터 API가 있으면 영상 통계를 붙입니다."""
import os, re, time, json, datetime
import requests
from . import llm

CATS = {
    "stock": "주식·경제 이슈 (종목, 지표, 정책, 시장 이벤트)", "tech": "테크·AI (기업, 제품, 서비스)", "coupang": "쇼핑·커머스 트렌드 (쿠팡·온라인 판매 이슈, 인기 상품군)",
    "biz": "국내 기업인·재벌", "gbiz": "해외 기업인·테크 리더", "politics": "국내 정치인·공공 인물", "global": "해외 정치인·글로벌 리더",
    "kpop": "아이돌·K-POP", "trot": "트로트 가수", "music": "대중가수·뮤지션", "actor": "배우·예능인·방송인", "soccer": "축구 선수·감독", "baseball": "야구 선수·감독",
    "sports": "종합 스포츠·국가대표", "creator": "유튜버·크리에이터", "food": "먹방·셰프·푸드 인물", "expert": "전문가·지식인", "incident": "사건·논란 (공개 보도된 사안 중심)", "world": "해외 화제 인물",
}
DAYS = {"1": 1, "7": 7, "15": 15, "30": 30}
CACHE = {}
TTL = 6 * 3600
YT = "https://www.googleapis.com/youtube/v3"


def _yt(path, params):
    r = requests.get(YT + "/" + path, params=dict(params, key=os.environ["YOUTUBE_API_KEY"]), timeout=30)
    if r.status_code >= 400:
        msg = r.text
        k = os.environ.get("YOUTUBE_API_KEY") or ""
        raise RuntimeError("유튜브 API 오류 %d: %s" % (r.status_code, (msg.replace(k, "***"))[:180]))
    return r.json()


def candidates(cat, days, provider=None, n=12):
    today = datetime.date.today().isoformat()
    label = CATS.get(cat, cat)
    prompt = f"""오늘은 {today}입니다. 한국 유튜브 시청자 기준으로 최근 {days}일 동안 화제가 된 [{label}] 주제/인물 {n}개를 검색으로 찾아 주세요.
조건: 공개 보도·공식 발표로 확인되는 내용만. 사생활 추측, 루머, 미확인 의혹은 제외. 각 항목의 '왜 지금'은 최근 {days}일 안의 구체적 사건(날짜 포함)으로 1~2문장.
JSON 배열만 출력: [{{"name":"이름 또는 주제","sub":"한 줄 소개","why_now":"","caution":"다룰 때 주의점(없으면 빈 문자열)","shorts":["쇼츠 아이디어 1","2","3"],"keywords":["유튜브 검색 키워드 5개"]}}]"""
    text, src, used = llm.ask(prompt, "당신은 한국 유튜브 트렌드 리서처입니다. 반드시 검색으로 확인하고, 확인 안 된 내용은 쓰지 않습니다. JSON만 출력합니다.", search=True, provider=provider)
    arr = llm.parse_json(text)
    if isinstance(arr, dict): arr = arr.get("items") or arr.get("people") or []
    out = []
    for it in arr[:n]:
        if not isinstance(it, dict) or not it.get("name"): continue
        out.append({"name": str(it["name"]), "sub": str(it.get("sub") or ""), "why_now": str(it.get("why_now") or ""), "caution": str(it.get("caution") or ""),
                    "shorts": [str(x) for x in (it.get("shorts") or [])][:3], "keywords": [str(x) for x in (it.get("keywords") or [])][:5]})
    return out, src, used


def video_stats(name, kws, days):
    """키워드로 최근 영상 10개를 찾아 조회수·구독자 대비 배율 등을 계산."""
    since = (datetime.datetime.utcnow() - datetime.timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    q = name
    s = _yt("search", {"part": "snippet", "q": q, "type": "video", "order": "viewCount", "maxResults": 10, "publishedAfter": since, "regionCode": "KR", "relevanceLanguage": "ko"})
    ids = [i["id"]["videoId"] for i in s.get("items", []) if i.get("id", {}).get("videoId")]
    if not ids: return {"videos": [], "total_views": 0, "max_views": 0, "speed": 0, "ratio_best": 0, "engage": 0}
    v = _yt("videos", {"part": "snippet,statistics,contentDetails", "id": ",".join(ids)})
    ch_ids = list({i["snippet"]["channelId"] for i in v.get("items", [])})
    c = _yt("channels", {"part": "statistics", "id": ",".join(ch_ids)}) if ch_ids else {"items": []}
    subs = {i["id"]: int(i["statistics"].get("subscriberCount") or 0) for i in c.get("items", [])}
    vids = []
    for i in v.get("items", []):
        st = i.get("statistics", {}); views = int(st.get("viewCount") or 0); sb = subs.get(i["snippet"]["channelId"], 0)
        likes = int(st.get("likeCount") or 0); com = int(st.get("commentCount") or 0)
        vids.append({"id": i["id"], "title": i["snippet"]["title"], "channel": i["snippet"]["channelTitle"], "views": views, "subs": sb, "ratio": round(views / sb, 1) if sb else 0,
                     "date": i["snippet"]["publishedAt"][:10], "likes": likes, "comments": com})
    vids.sort(key=lambda x: -x["views"])
    tv = sum(x["views"] for x in vids)
    return {"videos": vids, "total_views": tv, "max_views": vids[0]["views"] if vids else 0, "speed": round(tv / max(1, days)),
            "ratio_best": max([x["ratio"] for x in vids] or [0]), "engage": round(sum(x["likes"] + x["comments"] for x in vids) / tv * 100, 1) if tv else 0}


def run(cat, days, provider=None, progress=lambda m: None):
    days = DAYS.get(str(days), 1)
    key = (cat, days, provider or "")
    hit = CACHE.get(key)
    if hit and time.time() - hit[0] < TTL:
        progress("저장된 결과 사용(6시간 이내)"); return hit[1]
    progress("AI가 화제 주제를 검색하는 중")
    items, src, used = candidates(cat, days, provider)
    has_yt = bool(os.environ.get("YOUTUBE_API_KEY"))
    err = ""
    if has_yt:
        for k, it in enumerate(items):
            progress("유튜브 통계 수집 %d/%d" % (k + 1, len(items)))
            try: it["stats"] = video_stats(it["name"], it["keywords"], days)
            except Exception as e:
                it["stats"] = None; err = str(e)
                if "quota" in err.lower() or "403" in err: break
            time.sleep(0.2)
        items.sort(key=lambda x: -((x.get("stats") or {}).get("total_views") or 0))
    res = {"cat": cat, "days": days, "ai": used, "items": items, "sources": src, "yt": has_yt, "yt_error": err, "at": time.strftime("%Y-%m-%d %H:%M")}
    CACHE[key] = (time.time(), res)
    return res
