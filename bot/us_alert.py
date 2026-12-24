"""미장 규칙 알림 (텔레그램 전송만, 주문은 절대 내지 않음).
사용자가 고른 규칙에 해당하는 종목과 가격 기준선(이동평균, 손절선)을 계산해서 알려 준다. 종목 추천이 아니다.
설정(~/bot/.env, 모두 선택):
  ALERT_RULES=pullback,trend   (pullback=눌림목 반등, trend=추세 지속)  기본 pullback
  ALERT_STOP_PCT=3             손절선 = 매수가 -N%   기본 3
  ALERT_MAX=5                  한 번에 보낼 최대 종목 수  기본 5
  ALERT_MIN_PRICE=1            이 가격 미만 종목은 제외  기본 1
실행: python us_alert.py [--dry]   (cron 예: 평일 장 마감 후 06:15)"""
import os, sys, json, datetime
import us_scan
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

RULE_NAMES = {"pullback": "눌림목 반등 (종가>20일선, 전일 5일선 아래→오늘 5일선 위로)",
              "trend": "추세 지속 (종가>5일선>10일선>20일선, 20일 고점 3% 이내)"}

def ma(c, n, j=0):  # c: 최신순, j일 전 기준 n일 평균
    s = c[j:j + n]
    return sum(s) / len(s) if len(s) == n else None

def check(rows, rules):
    """rows: 최신순 일봉. 해당하는 규칙 이름 목록과 지표 반환"""
    cl = [float(r["clos"]) for r in rows if r.get("clos")]
    hi = [float(r["high"]) for r in rows if r.get("high")]
    if len(cl) < 25: return None
    c0, c1 = cl[0], cl[1]
    m5, m10, m20, m5p = ma(cl, 5), ma(cl, 10), ma(cl, 20), ma(cl, 5, 1)
    hit = []
    if "pullback" in rules and c0 > m20 and c1 < m5p and c0 > m5: hit.append("pullback")
    if "trend" in rules and c0 > m5 > m10 > m20 and c0 >= 0.97 * max(hi[:20]): hit.append("trend")
    if not hit: return None
    return {"hit": hit, "close": c0, "chg": (c0 / c1 - 1) * 100, "m5": m5, "m10": m10, "m20": m20, "hi20": max(hi[:20])}

def build(found, rules, stop, partial):
    L = ["🔎 [미장] 규칙 해당 종목 %d개" % len(found),
         "규칙: " + " / ".join(RULE_NAMES[r] for r in rules),
         "※ 이 알림은 규칙 계산 결과이며 종목 추천이 아닙니다. 주문은 직접 하시고, 판단과 책임도 본인에게 있습니다."]
    if partial: L.append("※ 장중 데이터라 마감 전 값입니다.")
    for f in found:
        L.append("")
        L.append("• %s  종가 $%.2f (%+.1f%%) · %s" % (f["sym"], f["close"], f["chg"], "눌림목 반등" if "pullback" in f["hit"] else "추세 지속"))
        L.append("  5일선 $%.2f · 10일선 $%.2f · 20일선 $%.2f · 20일 고점 $%.2f" % (f["m5"], f["m10"], f["m20"], f["hi20"]))
        L.append("  손절선: 매수가 -%g%% (종가 $%.2f에 샀다면 $%.2f)" % (stop, f["close"], f["close"] * (1 - stop / 100)))
    L.append("")
    L.append("매도 점검 기준(모의와 동일): 5일선 이탈 시 절반 정리, 10일선 이탈 또는 고점 대비 -4%%면 전량, 손절선은 매수가 -%g%%." % stop)
    return "\n".join(L)

def main():
    dry = "--dry" in sys.argv
    rules = [r.strip() for r in str(env("ALERT_RULES", "pullback")).split(",") if r.strip() in RULE_NAMES] or ["pullback"]
    stop = float(env("ALERT_STOP_PCT", 3)); cap = int(env("ALERT_MAX", 5)); minp = float(env("ALERT_MIN_PRICE", 1))
    cache = us_scan.load_cache(); found = []
    import time
    for s in us_scan.UNI:
        ex, rows = us_scan.one(s, cache); time.sleep(0.3)
        if not rows: continue
        r = check(rows, rules)
        if r and r["close"] >= minp:
            r["sym"] = s; found.append(r)
    found.sort(key=lambda x: -x["chg"]); found = found[:cap]
    h = datetime.datetime.now().hour; partial = h >= 23 or h < 6
    msg = build(found, rules, stop, partial) if found else "🔎 [미장] 규칙 해당 종목 없음\n규칙: " + " / ".join(RULE_NAMES[r] for r in rules)
    print(msg)
    if not dry and notify: notify.send(msg)

if __name__ == "__main__":
    main()
