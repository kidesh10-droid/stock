"""미장 규칙 알림 (텔레그램 전송만, 주문은 절대 내지 않음).
사용자가 고른 규칙에 해당하는 종목과 가격 기준선(이동평균, 손절선)을 계산해서 알려 준다. 종목 추천이 아니다.
설정(~/bot/.env, 모두 선택):
  ALERT_RULES=pullback,reversal,trend   (pullback=눌림목 반등, reversal=하락 후 방향 전환, trend=추세 지속)  기본 pullback,reversal
  ALERT_EXCLUDE=TQQQ,SOXL   알림에서 아예 뺄 종목(쉼표 구분)  기본 없음
  레버리지·인버스 ETF(TQQQ SOXL TSLL SQQQ SOXS)는 기본적으로 reversal 규칙에만 걸립니다.
  ALERT_STOP_PCT=3             손절선 = 매수가 -N%   기본 3
  ALERT_MAX=5                  한 번에 보낼 최대 종목 수  기본 5
  ALERT_MIN_PRICE=1            이 가격 미만 종목은 제외  기본 1
  ALERT_BUY_DIP=1              예약 매수가 = 종가 -N%   기본 1
  ALERT_TP1=5  ALERT_TP2=10    1차(절반)·2차(나머지) 익절가 = 매수가 +N%   기본 5, 10
실행: python us_alert.py [--dry]   (cron 예: 평일 장 마감 후 06:15)"""
import os, sys, json, datetime
import us_scan
try:
    import us
except Exception:
    us = None
try:
    import notify
except Exception:
    notify = None

def env(k, d):
    v = os.environ.get(k)
    if v is None:
        try:
            from dotenv import load_dotenv
            load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")); v = os.environ.get(k)
        except Exception:
            pass
    return v if v not in (None, "") else d

LEV = {"TQQQ", "SOXL", "TSLL", "SQQQ", "SOXS"}
RULE_NAMES = {"pullback": "눌림목 반등 (종가>20일선, 전일 5일선 아래→오늘 5일선 위로)",
              "reversal": "하락 후 방향 전환 (3일 전까지 5<10<20일선 역배열·20일 고점 대비 -10% 이하 → 오늘 종가>5일선, 5일선 상승, 종가>전일 고가)",
              "trend": "추세 지속 (종가>5일선>10일선>20일선, 20일 고점 3% 이내)"}

def ma(c, n, j=0):  # c: 최신순, j일 전 기준 n일 평균
    s = c[j:j + n]
    return sum(s) / len(s) if len(s) == n else None

def check(rows, rules, sym=""):
    """rows: 최신순 일봉. 해당하는 규칙 이름 목록과 지표 반환"""
    cl = [float(r["clos"]) for r in rows if r.get("clos")]
    hi = [float(r["high"]) for r in rows if r.get("high")]
    if len(cl) < 25: return None
    c0, c1 = cl[0], cl[1]
    m5, m10, m20, m5p = ma(cl, 5), ma(cl, 10), ma(cl, 20), ma(cl, 5, 1)
    hit = []
    if sym in LEV: rules = [r for r in rules if r == "reversal"]
    m5b, m10b, m20b = ma(cl, 5, 3), ma(cl, 10, 3), ma(cl, 20, 3)
    if "reversal" in rules and m5b and m10b and m20b and m5b < m10b < m20b and min(cl[:3]) <= 0.90 * max(hi[:20]) \
            and c0 > m5 and m5 > m5p and c0 > float(rows[1]["high"]): hit.append("reversal")
    if "pullback" in rules and c0 > m20 and c1 < m5p and c0 > m5: hit.append("pullback")
    if "trend" in rules and c0 > m5 > m10 > m20 and c0 >= 0.97 * max(hi[:20]): hit.append("trend")
    if not hit: return None
    dd = (min(cl[:3]) / max(hi[:20]) - 1) * 100
    return {"hit": hit, "dd": dd, "close": c0, "chg": (c0 / c1 - 1) * 100, "m5": m5, "m10": m10, "m20": m20, "hi20": max(hi[:20]), "lo5": min(float(r["low"]) for r in rows[:5] if r.get("low"))}

THEME = {"NVDA": "AI 반도체(GPU)", "TSLA": "전기차·자율주행", "AMD": "반도체(CPU·GPU)", "PLTR": "데이터·AI 소프트웨어", "SOFI": "핀테크(온라인 은행)",
 "RIVN": "전기차(트럭·SUV)", "LCID": "전기차(고급)", "COIN": "가상자산 거래소", "MARA": "비트코인 채굴", "RIOT": "비트코인 채굴", "HOOD": "온라인 증권·가상자산 중개",
 "SMCI": "AI 서버", "AFRM": "후불결제 핀테크", "UPST": "AI 대출심사 핀테크", "SOUN": "음성 AI", "IONQ": "양자컴퓨터", "RKLB": "소형 로켓·우주", "ACHR": "전기 수직이착륙기(UAM)",
 "JOBY": "전기 수직이착륙기(UAM)", "HIMS": "원격의료·건강 구독", "DKNG": "온라인 스포츠 베팅", "PLUG": "수소 연료전지", "NIO": "중국 전기차", "XPEV": "중국 전기차",
 "SNAP": "SNS(스냅챗)", "PINS": "SNS·이미지 광고", "ROKU": "스트리밍 플랫폼", "U": "게임 엔진(유니티)", "RBLX": "게임 플랫폼(로블록스)", "OPEN": "온라인 부동산 매매",
 "BBAI": "AI·정부 분석 소프트웨어", "QUBT": "양자컴퓨팅(광자)", "RGTI": "양자컴퓨터", "NU": "브라질 디지털 은행", "F": "자동차(포드)", "AAL": "항공", "CCL": "크루즈 여행",
 "UAL": "항공", "BAC": "대형 은행", "INTC": "반도체(인텔)", "GME": "게임 소매(밈주식)", "MSTR": "비트코인 보유 소프트웨어 기업", "AAPL": "스마트폰·빅테크", "MSFT": "클라우드·AI 빅테크",
 "META": "SNS·AI 빅테크", "AMZN": "이커머스·클라우드", "GOOGL": "검색·AI 빅테크", "NFLX": "스트리밍", "AVGO": "AI·통신 반도체", "MU": "메모리 반도체", "ARM": "반도체 설계(IP)",
 "TQQQ": "나스닥100 3배 레버리지 ETF", "SOXL": "반도체지수 3배 레버리지 ETF", "TSLL": "테슬라 2배 레버리지 ETF", "SQQQ": "나스닥100 3배 인버스 ETF", "SOXS": "반도체지수 3배 인버스 ETF"}

def why(f):
    """분야, 신호 이유, 현재 추세를 한두 줄로 요약"""
    h = f["hit"][0]
    if h == "reversal": sig = "하락 후 방향 전환 — 20일 고점 대비 %.0f%%까지 빠진 뒤 5일선 $%.2f를 회복하고 전일 고가를 넘음" % (f["dd"], f["m5"])
    elif h == "pullback": sig = "눌림목 반등 — 20일선 위 흐름에서 잠시 5일선 아래로 밀렸다가 5일선 $%.2f를 되찾음" % f["m5"]
    else: sig = "추세 지속 — 5일선>10일선>20일선 정배열로 20일 고점 근처에서 상승 유지"
    if f["close"] >= f["m20"]: tr = "20일선 위(중기 상승 흐름 유지)"
    else: tr = "아직 20일선 $%.2f 아래(%.1f%% 더 올라야 추세 전환, 지금은 단기 반등 단계)" % (f["m20"], (f["m20"] / f["close"] - 1) * 100)
    w = " 오늘 %+.1f%% 급등해 되돌림 가능성도 있음." % f["chg"] if f["chg"] >= 6 else ""
    return "분야: %s\n  신호: %s\n  추세: %s.%s" % (THEME.get(f["sym"], "-"), sig, tr, w)

def build(found, rules, stop, partial, dip, tp1, tp2):
    L = ["🔎 [미장] 내일 밤 예약주문 후보 %d개 (규칙 해당 종목)" % len(found),
         "규칙: " + " / ".join(RULE_NAMES[r] for r in rules),
         "※ 규칙·공식으로 계산한 기준가이며 종목 추천이 아닙니다. 주문은 직접 하시고, 판단과 책임도 본인에게 있습니다."]
    if partial: L.append("※ 장중 데이터라 마감 전 값입니다.")
    for f in found:
        hi = f["close"] * (1 - dip / 100.0)
        lo = f["m5"] if f["m5"] < hi * 0.995 else hi * 0.98   # 구간 하단: 5일선(지지선), 너무 가까우면 상단 -2%
        lo = max(lo, f["close"] * 0.95)                        # 종가 -5%보다 깊게는 잡지 않음
        mid = (lo + hi) / 2.0
        L.append("")
        L.append("• %s  종가 $%.2f (%+.1f%%) · %s" % (f["sym"], f["close"], f["chg"], {"pullback": "눌림목 반등", "reversal": "하락 후 방향 전환", "trend": "추세 지속"}[f["hit"][0]]))
        L.append("  매수 허용 구간 $%.2f ~ $%.2f  (분할 예: $%.2f / $%.2f / $%.2f) — 구간 안에서 체결되면 매수, 구간 위에 머물면 안 삼" % (lo, hi, lo, mid, hi))
        L.append("  손절가 $%.2f (구간 하단 -%g%%) · 1차 익절 $%.2f (구간 중간가 +%g%%, 절반) · 2차 익절 $%.2f (+%g%%, 나머지)" % (lo * (1 - stop / 100.0), stop, mid * (1 + tp1 / 100.0), tp1, mid * (1 + tp2 / 100.0), tp2))
        L.append("  " + why(f))
        if f.get("now"):
            n = f["now"]
            L.append("  지금 바로 사면(현재가 $%.2f, %+.1f%% vs 종가): 손절 $%.2f · 1차 익절 $%.2f · 2차 익절 $%.2f" % (n, (n / f["close"] - 1) * 100, n * (1 - stop / 100.0), n * (1 + tp1 / 100.0), n * (1 + tp2 / 100.0)))
        L.append("  참고선: 5일선 $%.2f · 10일선 $%.2f · 20일선 $%.2f · 20일 고점 $%.2f · 최근 5일 저점 $%.2f" % (f["m5"], f["m10"], f["m20"], f["hi20"], f["lo5"]))
    L.append("")
    L.append("※ '지금 바로 사면' 가격은 조회 시점 시세(프리마켓은 지연되거나 거래가 적을 수 있음)입니다. 장 시작 전에는 호가 차이가 클 수 있어 지정가로 주문하세요.")
    L.append("※ 매수가 체결되면 손절·익절 주문을 바로 걸어야 합니다. 예약 매수만 걸고 자면 체결 후 손절선이 없는 상태가 됩니다. 증권사 앱의 예약·조건 주문 방식은 증권사마다 달라 직접 확인하세요.")
    L.append("※ 수수료·환전비용이 편도 약 0.35%라 익절폭이 작으면 남는 게 적습니다. 기준 퍼센트는 설정(.env)으로 바꿀 수 있습니다.")
    return "\n".join(L)

def main():
    dry = "--dry" in sys.argv
    rules = [r.strip() for r in str(env("ALERT_RULES", "pullback,reversal")).split(",") if r.strip() in RULE_NAMES] or ["pullback", "reversal"]
    stop = float(env("ALERT_STOP_PCT", 3)); dip = float(env("ALERT_BUY_DIP", 1)); tp1 = float(env("ALERT_TP1", 5)); tp2 = float(env("ALERT_TP2", 10)); cap = int(env("ALERT_MAX", 5)); minp = float(env("ALERT_MIN_PRICE", 1))
    cache = us_scan.load_cache(); found = []
    import time
    exc = set(x.strip().upper() for x in str(env("ALERT_EXCLUDE", "")).split(",") if x.strip())
    for s in us_scan.UNI:
        if s in exc: continue
        ex, rows = us_scan.one(s, cache); time.sleep(0.3)
        if not rows: continue
        r = check(rows, rules, s)
        if r and r["close"] >= minp:
            r["sym"] = s; r["ex"] = ex; found.append(r)
    found.sort(key=lambda x: -x["chg"]); found = found[:cap]
    for f in found:   # 지금 사면 기준(현재가). 조회 실패 시 생략
        f["now"] = None
        if us is not None:
            try:
                f["now"] = float(us.price(f["sym"], f["ex"])[0]); time.sleep(0.6)
            except Exception:
                pass
    h = datetime.datetime.now().hour; partial = h >= 23 or h < 6
    msg = build(found, rules, stop, partial, dip, tp1, tp2) if found else "🔎 [미장] 규칙 해당 종목 없음\n규칙: " + " / ".join(RULE_NAMES[r] for r in rules)
    print(msg)
    if not dry and notify: notify.send(msg)

if __name__ == "__main__":
    main()
