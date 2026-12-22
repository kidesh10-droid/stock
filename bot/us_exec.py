# 주문서(queue/us_orders.json)를 받아 모의 주문을 실행한다. 모의 전용.
#   python us_exec.py            : 새 주문서가 있으면 실행
#   python us_exec.py --flatten  : 보유 전량 청산(당일 마감용)
#   python us_exec.py --dry      : 전송 없이 미리보기
import os, sys, json, subprocess, datetime
import kis, us, safety
try:
    import notify
except Exception:
    notify = None

HERE = os.path.dirname(os.path.abspath(__file__))
QFILE = os.path.expanduser("~/dash/bot/queue/us_orders.json")
STATE = os.path.join(HERE, "data", "us_exec_state.json")
LOG = os.path.join(HERE, "logs", "us_exec.log")
TRADES = os.path.join(HERE, "data", "us_trades.json")
MAX_ORDERS_PER_DAY = 20
MAX_USD_PER_ORDER = 1000
us.MAX_USD = MAX_USD_PER_ORDER

def tg(text):
    try:
        if notify: notify.send(text)
    except Exception:
        pass

def log(m):
    line = "%s %s" % (datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"), m)
    print(line); os.makedirs(os.path.dirname(LOG), exist_ok=True); open(LOG, "a", encoding="utf-8").write(line + "\n")

def rec(**kw):
    try: L = json.load(open(TRADES))
    except Exception: L = []
    kw["ts"] = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    L.append(kw); os.makedirs(os.path.dirname(TRADES), exist_ok=True)
    json.dump(L[-1000:], open(TRADES, "w"), ensure_ascii=False)

def st():
    try: return json.load(open(STATE))
    except Exception: return {"done": [], "day": "", "n": 0}

def save(s):
    os.makedirs(os.path.dirname(STATE), exist_ok=True); json.dump(s, open(STATE, "w"))

def count(s):
    today = datetime.date.today().isoformat()
    if s["day"] != today: s["day"] = today; s["n"] = 0
    return s

def safety_realized():
    """오늘 거래의 확정 손익(달러, 비용 가정 포함). 체결가 조회 실패 시 지정가 기준."""
    try: T = json.load(open(TRADES))
    except Exception: return 0.0
    today = datetime.date.today().isoformat()
    R = [t for t in T if t.get("ts", "").startswith(today) and t.get("status") != "실패"]
    try: F = us.fills(2)
    except Exception: F = {}
    rt = (float(os.environ.get("FEE_PCT") or 0.25) + float(os.environ.get("FX_PCT") or 0.10)) / 100
    pos = {}
    for t in R:
        f = F.get(str(t.get("odno", "")).lstrip("0"))
        q, px = (f["qty"], f["price"]) if f and f["qty"] > 0 else (int(t["qty"]), float(t["limit"]))
        p = pos.setdefault(t["sym"], {"bq": 0, "bc": 0.0, "sq": 0, "sc": 0.0})
        if t["side"] == "buy": p["bq"] += q; p["bc"] += q * px
        else: p["sq"] += q; p["sc"] += q * px
    tot = 0.0
    for p in pos.values():
        m = min(p["bq"], p["sq"])
        if m > 0:
            b = p["bc"] / p["bq"]; sv = p["sc"] / p["sq"]; tot += (sv - b) * m - (b * m + sv * m) * rt
    return tot

def run_orders(dry):
    subprocess.run(["git", "-C", os.path.expanduser("~/dash"), "pull", "-q"])
    try: q = json.load(open(QFILE))
    except Exception: print("주문서 없음"); return
    s = count(st())
    if q.get("id") in s["done"]: print("이미 실행한 주문서:", q.get("id")); return
    nsym, tpnl = None, None
    try:
        hb = [h for h in (us.balance().get("output1") or []) if int(float(h.get("ovrs_cblc_qty") or 0)) > 0]
        nsym = len(hb); tpnl = sum(float(h.get("frcr_evlu_pfls_amt") or 0) for h in hb) + safety_realized()
    except Exception as e: log("안전장치용 잔고 조회 실패(한도 일부만 적용): %s" % str(e)[:80])
    for o in q.get("orders", []):
        if s["n"] >= MAX_ORDERS_PER_DAY: log("하루 주문 한도 초과, 중단"); break
        if o["side"] == "buy":
            ok, why = safety.pre_buy(o["sym"], int(o["qty"]), float(o["limit"]), nsym or 0, tpnl)
            if not ok:
                log("안전장치로 매수 건너뜀 %s %s주: %s" % (o["sym"], o["qty"], why)); tg("🛡️ 안전장치로 매수 건너뜀 %s %s주\n사유: %s" % (o["sym"], o["qty"], why))
                if "하루 최대 손실" in why: safety.trip(why, tg)
                continue
        msg = "%s %s %s주 지정가 %s (%s)" % (o["side"], o["sym"], o["qty"], o["limit"], o.get("reason", ""))
        if dry: log("[미리보기] " + msg); continue
        try:
            no = us.order(o["sym"], o["side"], int(o["qty"]), float(o["limit"]), o.get("ex", "NAS"))
            s["n"] += 1; safety.record(o["side"], int(o["qty"]) * float(o["limit"]), True); log("주문 성공 #%s %s" % (no, msg))
            if o["side"] == "buy": s.setdefault("entries", {}).setdefault(o["sym"], datetime.date.today().isoformat())
            rec(qid=q.get("id"), sym=o["sym"], ex=o.get("ex", "NAS"), side=o["side"], qty=int(o["qty"]), limit=float(o["limit"]), reason=o.get("reason", ""), odno=str(no), status="접수")
            tg("%s %s %s주 주문 접수 (지정가 $%s)\n이유: %s" % ("📈 매수" if o["side"] == "buy" else "📉 매도", o["sym"], o["qty"], o["limit"], o.get("reason", "-")))
        except Exception as e:
            log("주문 실패 %s -> %s" % (msg, e)); safety.record(o["side"], 0, False)
            if safety.too_many_fails(): safety.trip("주문이 연속 %d번 실패" % safety.lim("MAX_FAILS"), tg)
            rec(qid=q.get("id"), sym=o["sym"], ex=o.get("ex", "NAS"), side=o["side"], qty=int(o["qty"]), limit=float(o["limit"]), reason=o.get("reason", ""), odno="", status="실패", err=str(e)[:120])
            tg("⚠️ 주문 실패 %s %s %s주\n사유: %s" % (o["side"], o["sym"], o["qty"], str(e)[:120]))
            if safety.stopped() and o["side"] == "buy": log("중단 스위치 작동, 남은 매수 주문 중지"); break
    if not dry: s["done"].append(q.get("id")); s["done"] = s["done"][-50:]; save(s)

STOP_PCT = float(os.environ.get("US_STOP_PCT", "3"))     # 손절 % (빠르게)

def _busdays(a, b):
    n = 0; d = a
    while d < b:
        d += datetime.timedelta(days=1)
        if d.weekday() < 5: n += 1
    return n

def flatten(dry):
    """매일 05:40 보유 종목 점검 (exitrules.py): 손절 -3%, 차트가 꺾이면 분할 매도. 고정 익절 없음."""
    import time, exitrules, us_scan
    s = st(); ent = s.setdefault("entries", {}); half = s.setdefault("half", {}); today = datetime.date.today()
    et = (datetime.datetime.now() - datetime.timedelta(hours=14)).strftime("%Y%m%d")  # 진행 중인 미국 당일 봉은 제외
    d = us.balance()
    for h in d.get("output1") or []:
        q = int(float(h.get("ovrs_cblc_qty") or 0))
        if q <= 0: continue
        sym = h["ovrs_pdno"]; ex = {"NASD": "NAS", "NYSE": "NYS", "AMEX": "AMS"}.get(h.get("ovrs_excg_cd"), "NAS")
        try: p, _ = us.price(sym, ex)
        except Exception as e: log("시세 실패 %s %s" % (sym, e)); continue
        try: avg = float(h.get("pchs_avg_pric") or 0)
        except Exception: avg = 0
        e0 = ent.get(sym); days = _busdays(datetime.date.fromisoformat(e0), today) if e0 else 0
        hist = []; peak = max(p, avg)
        try:
            time.sleep(1.1); rows = us_scan.daily(sym, ex) or []
            rows = [r for r in rows if str(r.get("xymd") or "") < et][::-1]
            hist = [float(r["clos"]) for r in rows]
            e0c = e0.replace("-", "") if e0 else ""
            peak = max([p, avg] + [float(r["clos"]) for r in rows if (not e0c or str(r["xymd"]) >= e0c)])
        except Exception as e: log("일봉 실패 %s %s (손절만 적용)" % (sym, str(e)[:60]))
        act, qty, reason = exitrules.decide(hist, p, avg, q, half.get(sym), days, peak, STOP_PCT, trend=bool(hist))
        pct = (p / avg - 1) * 100 if avg > 0 else 0
        if not act:
            log("보유 유지 %s %s주 %d일차 %+.1f%%" % (sym, q, days, pct)); continue
        lp = round(p * 0.98, 2)
        if dry: log("[미리보기] %s 매도 %s %s주 %.2f [%s]" % ("분할" if act == "half" else "전량", sym, qty, lp, reason)); continue
        try:
            for _try in range(3):
                try: no = us.order(sym, "sell", qty, lp, ex); break
                except Exception as ee:
                    if "EGW00201" in str(ee) and _try < 2: time.sleep(2); continue
                    raise
            time.sleep(1.2); log("매도 주문 #%s %s %s주 %.2f [%s]" % (no, sym, qty, lp, reason))
            if act == "half": half[sym] = today.isoformat()
            else: ent.pop(sym, None); half.pop(sym, None)
            save(s)
            rec(qid="flatten", sym=sym, ex=ex, side="sell", qty=qty, limit=lp, reason=reason, odno=str(no), status="접수")
            tg("🧹 %s 접수 %s %s주 (지정가 $%.2f)\n사유: %s" % ("분할 매도" if act == "half" else "매도", sym, qty, lp, reason))
        except Exception as e:
            log("매도 실패 %s %s" % (sym, e)); tg("⚠️ 매도 실패 %s: %s" % (sym, str(e)[:100])); rec(qid="flatten", sym=sym, ex=ex, side="sell", qty=qty, limit=lp, reason=reason, odno="", status="실패", err=str(e)[:120])

LEDGER = os.path.join(HERE, "data", "pnl_ledger.json")

def _won(n): return "%s%s원" % ("+" if n > 0 else ("-" if n < 0 else ""), format(abs(int(round(n))), ","))
def fx():
    """원/달러 환율. Yahoo 실패 시 FX_KRW 환경변수, 그것도 없으면 1,450."""
    try:
        import requests
        r = requests.get("https://query1.finance.yahoo.com/v8/finance/chart/KRW=X?range=1d&interval=1d", headers={"User-Agent": "Mozilla/5.0"}, timeout=8)
        v = float(r.json()["chart"]["result"][0]["meta"]["regularMarketPrice"])
        if 800 < v < 3000: return v
    except Exception: pass
    try: return float(os.environ.get("FX_KRW") or 1450)
    except Exception: return 1450.0

FX = [None]
def _usdw(n):
    if FX[0] is None: FX[0] = fx()
    return "%s (%s)" % (_usd(n), _won(n * FX[0]))

def _usd(n): return "%s$%s" % ("+" if n > 0 else ("-" if n < 0 else ""), format(abs(n), ",.2f"))

def _ledger(key, val):
    try: L = json.load(open(LEDGER))
    except Exception: L = {}
    L[key] = val
    json.dump(L, open(LEDGER, "w"), ensure_ascii=False, indent=1)
    return L

def kr_section():
    """국장: 계좌 총평가 - 초기 1,000만원 = 누적, 오늘 보유손익."""
    import kis
    d = kis.balance()
    o2 = (d.get("output2") or [{}])[0]
    tot = float(o2.get("tot_evlu_amt") or 0)
    hold = [h for h in (d.get("output1") or []) if int(h.get("hldg_qty") or 0) > 0]
    lines = ["🇰🇷 국장 (모의)"]
    if hold:
        for h in hold:
            lines.append("- %s %s주 평가손익 %s (%.1f%%)" % (h["prdt_name"], h["hldg_qty"], _won(float(h["evlu_pfls_amt"])), float(h["evlu_pfls_rt"])))
    else:
        lines.append("- 보유 종목 없음")
    cum = tot - 10000000 if tot else 0
    lines.append("총평가 %s원 / 누적손익 %s (초기 1,000만원 대비)" % (format(int(tot), ","), _won(cum)))
    return lines, cum

def us_section(R, T=None):
    try: F = us.fills(3)
    except Exception: F = {}
    rt = (float(os.environ.get("FEE_PCT") or 0.25) + float(os.environ.get("FX_PCT") or 0.10)) / 100  # 매수·매도 각각 수수료+환전비용(가정)
    est = False
    pos = {}
    for t in R:
        if t.get("status") == "실패": continue
        f = F.get(str(t.get("odno", "")).lstrip("0"))
        if f and f["qty"] > 0: q, px = f["qty"], f["price"]
        else: q, px, est = int(t["qty"]), float(t["limit"]), True
        p = pos.setdefault(t["sym"], {"bq": 0, "bc": 0.0, "sq": 0, "sc": 0.0})
        if t["side"] == "buy": p["bq"] += q; p["bc"] += q * px
        else: p["sq"] += q; p["sc"] += q * px
    B = sum(p["bc"] for p in pos.values()); Sd = sum(p["sc"] for p in pos.values())
    # 이월분: 어제 이전에 산 종목을 오늘 팔았다면, 이전 매수 기록으로 매수가를 채워 손익을 계산한다
    carry = set()
    if T:
        Rid = set(id(x) for x in R)
        for sym, p in pos.items():
            deficit = p["sq"] - p["bq"]
            if deficit <= 0: continue
            hb = [t for t in T if id(t) not in Rid and t.get("sym") == sym and t.get("status") != "실패" and t.get("side") == "buy"]
            hs = [t for t in T if id(t) not in Rid and t.get("sym") == sym and t.get("status") != "실패" and t.get("side") == "sell"]
            openq = sum(int(t["qty"]) for t in hb) - sum(int(t["qty"]) for t in hs)
            if openq <= 0 or not hb: continue
            use = min(openq, deficit); avgc = sum(int(t["qty"]) * float(t["limit"]) for t in hb) / sum(int(t["qty"]) for t in hb)
            p["bq"] += use; p["bc"] += use * avgc; carry.add(sym); est = True
    _usdw(0)
    lines = ["🇺🇸 미장 (모의, 달러)", "총 매수 %s / 총 매도 %s / 거래 합산 %s" % ("$%s" % format(B, ",.2f"), "$%s" % format(Sd, ",.2f"), "$%s" % format(B + Sd, ",.2f"))]
    wins = loss = gross = cost = mb = 0.0
    for sym, p in pos.items():
        m = min(p["bq"], p["sq"])
        if m <= 0:
            lines.append("- %s 매수 %d주 (미청산)" % (sym, p["bq"])); continue
        bavg = p["bc"] / p["bq"]; savg = p["sc"] / p["sq"]
        g = (savg - bavg) * m; c = (bavg * m + savg * m) * rt; pnl = g - c
        gross += g; cost += c; mb += bavg * m
        tag = "익절 ✅" if pnl > 0 else ("손실 ❌" if pnl < 0 else "본전")
        if pnl > 0: wins += pnl
        else: loss += pnl
        lines.append("- %s %s %s %+.2f%% (%d주%s)" % (sym, tag, _usdw(pnl), pnl / (bavg * m) * 100, m, ", 이월분" if sym in carry else ""))
    net = wins + loss
    lines.append("손익(비용 전) %s" % _usdw(gross))
    lines.append("수수료·환전비용(추정) -$%.2f (%s)" % (cost, _won(-cost * FX[0])))
    lines.append("익절 합계 %s\n손실 합계 %s\n순손익 %s %s\n(환율 1달러=%s원, 비용 가정 %.2f%%/건)" % (_usdw(wins), _usdw(loss), _usdw(net), ("수익률 %+.2f%%" % (net / mb * 100)) if mb else "", format(int(FX[0] or 0), ","), rt * 100))
    if est: lines.append("※ 체결가 조회 실패·이월 종목은 지정가 기준 추정치")
    try:
        d = us.balance()
        hold = [h for h in (d.get("output1") or []) if int(float(h.get("ovrs_cblc_qty") or 0)) > 0]
        lines.append("남은 보유: " + (", ".join("%s %s주" % (h["ovrs_pdno"], int(float(h["ovrs_cblc_qty"]))) for h in hold) if hold else "없음"))
    except Exception: pass
    return lines, net

def report(kr_only=False):
    now = datetime.datetime.now(); today = now.date().isoformat()
    lines = ["📋 모의투자 마감 결과 (%s)" % today]
    cum_us = 0.0; cum_kr = 0.0
    if not kr_only:
        try: T = json.load(open(TRADES))
        except Exception: T = []
        from_ts = (now - datetime.timedelta(hours=14)).strftime("%Y-%m-%d %H:%M:%S")
        R = [t for t in T if t.get("ts", "") >= from_ts]
        lines.append("미장 주문 %d건 (실패 %d)" % (len(R), sum(1 for t in R if t.get("status") == "실패")))
        try:
            l, net = us_section(R, T); lines += l
            try: L = json.load(open(LEDGER))
            except Exception: L = {}
            L2 = _ledger("us_" + today, net); cum_us = sum(v for k, v in L2.items() if k.startswith("us_"))
            lines.append("미장 누적 손익 %s" % _usdw(cum_us))
        except Exception as e: lines.append("미장 집계 실패: %s" % str(e)[:80])
    try:
        l, cum_kr = kr_section(); lines += l
    except Exception as e: lines.append("국장 집계 실패: %s" % str(e)[:80])
    tg("\n".join(lines)); print("\n".join(lines))


def daily():
    """장마감 종합(국장 마감 후): 미장(오늘 아침 마감분) + 국장 + 합산 + 최근 일자별 표."""
    now = datetime.datetime.now(); today = now.date().isoformat()
    lines = ["📊 오늘의 종합 마감 (%s)" % today]
    net = 0.0; cum_kr = 0.0
    try: T = json.load(open(TRADES))
    except Exception: T = []
    from_ts = (now - datetime.timedelta(hours=18)).strftime("%Y-%m-%d %H:%M:%S")
    R = [t for t in T if t.get("ts", "") >= from_ts]
    if R:
        try:
            l, net = us_section(R, T); lines += l
        except Exception as e: lines.append("미장 집계 실패: %s" % str(e)[:80])
    else:
        lines.append("🇺🇸 미장: 오늘 매매 없음")
    lines.append("")
    try:
        l, cum_kr = kr_section(); lines += l
    except Exception as e: lines.append("국장 집계 실패: %s" % str(e)[:80])
    _usdw(0); f = FX[0] or 1450.0
    L = _ledger("us_" + today, net)
    L = _ledger("kr_" + today, cum_kr)
    cum_us = sum(v for k, v in L.items() if k.startswith("us_"))
    krs = sorted(k for k in L if k.startswith("kr_"))
    krd = {}
    for i, k in enumerate(krs):
        krd[k[3:]] = (L[k] - L[krs[i - 1]]) if i else None
    days = sorted({k[3:] for k in L if k[:3] in ("us_", "kr_")})[-7:]
    lines.append("")
    lines.append("💰 합산 (환율 %s원)" % format(int(f), ","))
    kd = krd.get(today)
    tot_today = net * f + (kd or 0)
    lines.append("오늘 미장 %s + 국장 %s = %s" % (_won(net * f), _won(kd) if kd is not None else "집계시작", _won(tot_today)))
    lines.append("누적 미장 %s + 국장 %s = %s" % (_won(cum_us * f), _won(cum_kr), _won(cum_us * f + cum_kr)))
    if len(days) > 1:
        lines.append("")
        lines.append("📅 일자별 손익 (미장·국장·합산, 원)")
        for d in reversed(days):
            u = L.get("us_" + d); k = krd.get(d)
            uw = (u or 0) * f
            lines.append("%s  %s · %s · %s" % (d[5:], _won(uw) if u is not None else "-", _won(k) if k is not None else "-", _won(uw + (k or 0))))
    lines.append("※ 비용(수수료·환전)은 추정치, 모의투자 기준")
    tg("\n".join(lines)); print("\n".join(lines))


if __name__ == "__main__":
    dry = "--dry" in sys.argv
    if "--daily" in sys.argv: daily()
    elif "--report-kr" in sys.argv: report(True)
    elif "--report" in sys.argv: report()
    elif "--flatten" in sys.argv: flatten(dry)
    else: run_orders(dry)
