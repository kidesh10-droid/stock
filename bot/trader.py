"""모의투자 자동매매 (눌림목 반등 규칙, 실험용). 기본은 주문 없이 로그만(드라이런), --live 를 붙여야 모의 주문을 냅니다."""
import sys, os, csv, json, time, datetime as dt
import kis, guard, config as C
try:
    import notify
except Exception:
    notify = None

def tg(t):
    try:
        if notify: notify.send(t)
    except Exception: pass

LIVE = "--live" in sys.argv
STATE = "state_trader.json"
ALLOC = getattr(C, "ALLOC_KRW", 1000000)
MAXPOS = getattr(C, "MAX_POSITIONS", 5)
STOP = getattr(C, "STOP_PCT", 5) / 100.0
TAKE = getattr(C, "TAKE_PCT", 3) / 100.0
HOLD = getattr(C, "HOLD_DAYS", 5)
DAILY = "/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice"

def universe():
    return [l.strip() for l in open("data/universe.txt") if l.strip()]

def load_state():
    try:
        return json.load(open(STATE))
    except Exception:
        return {"entries": {}, "pending": [], "signal_date": "", "bought_date": ""}

def save_state(s):
    json.dump(s, open(STATE, "w"))

def call(path, tr, params):
    d = {}
    for _ in range(3):
        d = kis.get(path, tr, params)
        if d.get("msg_cd") == "EGW00201":
            time.sleep(2)
            continue
        return d
    return d

def read_csv(code):
    p = "data/daily_%s.csv" % code
    rows = {}
    if os.path.exists(p):
        for r in csv.DictReader(open(p)):
            rows[r["date"]] = [r["open"], r["high"], r["low"], r["close"], r["volume"]]
    return rows

def topup(code):
    rows = read_csv(code)
    today = dt.date.today()
    if rows:
        start = dt.datetime.strptime(max(rows), "%Y%m%d").date()
    else:
        start = today - dt.timedelta(days=60)
    d = call(DAILY, "FHKST03010100", {
        "FID_COND_MRKT_DIV_CODE": "J", "FID_INPUT_ISCD": code,
        "FID_INPUT_DATE_1": start.strftime("%Y%m%d"), "FID_INPUT_DATE_2": today.strftime("%Y%m%d"),
        "FID_PERIOD_DIV_CODE": "D", "FID_ORG_ADJ_PRC": "0"})
    if d.get("rt_cd") != "0":
        raise RuntimeError("%s %s" % (d.get("msg_cd"), d.get("msg1")))
    for r in d.get("output2") or []:
        if r.get("stck_bsop_date"):
            rows[r["stck_bsop_date"]] = [r["stck_oprc"], r["stck_hgpr"], r["stck_lwpr"], r["stck_clpr"], r["acml_vol"]]
    with open("data/daily_%s.csv" % code, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["date", "open", "high", "low", "close", "volume"])
        for k in sorted(rows):
            w.writerow([k] + rows[k])
    return rows

def signals():
    """눌림목 반등: 종가>20일선, 전날 종가<5일선, 오늘 종가>5일선"""
    cand = []; last = ""
    for code in universe():
        try:
            rows = topup(code)
        except Exception as e:
            guard.log("일봉 갱신 실패 %s: %s" % (code, str(e)[:80]))
            continue
        ds = sorted(rows)
        if len(ds) < 30:
            continue
        c = [float(rows[k][3]) for k in ds]
        i = len(c) - 1
        last = max(last, ds[-1])
        ma = lambda n, j: sum(c[j - n + 1:j + 1]) / n
        if c[i] > ma(20, i) and c[i - 1] < ma(5, i - 1) and c[i] > ma(5, i):
            cand.append((c[i] / c[i - 1] - 1, code))
    cand.sort(reverse=True)  # 반등 폭이 큰 종목부터 (자리가 적어 집중 투자)
    return [x[1] for x in cand], last

def positions():
    out = []
    for p in kis.balance()["output1"]:
        q = int(p["hldg_qty"])
        if q > 0:
            out.append({"code": p["pdno"], "name": p["prdt_name"], "qty": q,
                        "avg": float(p["pchs_avg_pric"]), "cur": float(p["prpr"])})
    return out

def busdays(a, b):
    n = 0; d = a
    while d < b:
        d += dt.timedelta(days=1)
        if d.weekday() < 5:
            n += 1
    return n

def do_buys(s):
    t = guard.now().strftime("%Y%m%d")
    if s.get("bought_date") == t:
        return
    held = {p["code"] for p in positions()}
    slots = MAXPOS - len(held)
    for code in s.get("pending", []):
        if slots <= 0:
            break
        if code in held:
            continue
        try:
            px = kis.price(code)
            qty = int(ALLOC // px)
            if qty < 1:
                guard.log("매수 건너뜀 %s: 1주 가격이 배정 금액보다 큼(%d원)" % (code, px)); continue
            ok, why = guard.check_order(code, "buy", qty, px)
            if not ok:
                guard.log("매수 차단 %s: %s" % (code, why)); continue
            if LIVE:
                no = kis.order(code, "buy", qty)
                guard.record_order(code, "buy", qty, px)
                guard.log("모의 매수 주문 %s %d주 (주문번호 %s)" % (code, qty, no))
                tg("📈 [국장 모의] 매수 %s %d주 (약 %s원)\n규칙: 눌림목 반등" % (code, qty, format(int(px * qty), ",")))
            else:
                guard.log("DRY 매수 %s %d주 @%d" % (code, qty, px))
            s["entries"][code] = t
            slots -= 1
        except Exception as e:
            guard.log("매수 오류 %s: %s" % (code, str(e)[:100]))
    s["bought_date"] = t; s["pending"] = []
    save_state(s)

def manage_exits(s):
    today = guard.now().date()
    hm = (guard.now().hour, guard.now().minute)
    for p in positions():
        pnl = p["cur"] / p["avg"] - 1
        ed = s["entries"].get(p["code"])
        held_days = busdays(dt.datetime.strptime(ed, "%Y%m%d").date(), today) if ed else 0
        reason = None
        if pnl <= -STOP: reason = "손절 %.1f%%" % (pnl * 100)
        elif pnl >= TAKE: reason = "익절 %.1f%%" % (pnl * 100)
        elif held_days >= HOLD and hm >= (15, 10): reason = "보유 %d일 청산" % held_days
        if not reason:
            continue
        try:
            if LIVE:
                no = kis.order(p["code"], "sell", p["qty"])
                guard.log("모의 매도 주문 %s %d주 [%s] (주문번호 %s)" % (p["code"], p["qty"], reason, no))
                tg("%s [국장 모의] 매도 %s %s %d주 [%s] 손익 %+.1f%%" % ("📉", p["code"], p["name"], p["qty"], reason, pnl * 100))
                if pnl < 0:
                    guard.add_loss((p["avg"] - p["cur"]) * p["qty"])
                s["entries"].pop(p["code"], None); save_state(s)
            else:
                guard.log("DRY 매도 %s %d주 [%s]" % (p["code"], p["qty"], reason))
        except Exception as e:
            guard.log("매도 오류 %s: %s" % (p["code"], str(e)[:100]))

def main_loop():
    guard.log("자동매매 시작 (%s)" % ("모의 주문 실행" if LIVE else "드라이런"))
    while True:
        try:
            s = load_state()
            if guard.stopped():
                guard.log("STOP 파일 감지: 모든 동작 중지, 종료")
                return
            now = guard.now(); hm = (now.hour, now.minute); t = now.strftime("%Y%m%d")
            if now.weekday() < 5:
                if (9, 0) <= hm < (9, 30):
                    do_buys(s)
                if (9, 0) <= hm <= (15, 20):
                    manage_exits(s)
                if hm >= (15, 45) and s.get("signal_date") != t:
                    cand, last = signals()
                    s["pending"] = cand; s["signal_date"] = t; s["bought_date"] = ""
                    save_state(s)
                    guard.log("신호 %d개 (데이터 기준 %s): %s" % (len(cand), last, cand))
                    tg("🔎 [국장 모의] 눌림목 반등 신호 %d개: %s\n내일 9:00~9:30에 매수 시도(최대 %d종목)" % (len(cand), ", ".join(cand) if cand else "없음", MAXPOS))
        except Exception as e:
            guard.log("루프 오류: %s" % str(e)[:120])
        time.sleep(60)

if __name__ == "__main__":
    if "--signals" in sys.argv:
        cand, last = signals()
        print("데이터 기준일:", last)
        print("눌림목 반등 신호 종목:", cand if cand else "없음")
    elif "--status" in sys.argv:
        for p in positions():
            print(p["code"], p["name"], p["qty"], "주 평균", p["avg"], "현재", p["cur"], "손익 %+.1f%%" % ((p["cur"] / p["avg"] - 1) * 100))
        print("(보유 종목 끝)")
    else:
        main_loop()
