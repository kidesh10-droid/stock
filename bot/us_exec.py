# 주문서(queue/us_orders.json)를 받아 모의 주문을 실행한다. 모의 전용.
#   python us_exec.py            : 새 주문서가 있으면 실행
#   python us_exec.py --flatten  : 보유 전량 청산(당일 마감용)
#   python us_exec.py --dry      : 전송 없이 미리보기
import os, sys, json, subprocess, datetime
import kis, us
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

def run_orders(dry):
    subprocess.run(["git", "-C", os.path.expanduser("~/dash"), "pull", "-q"])
    try: q = json.load(open(QFILE))
    except Exception: print("주문서 없음"); return
    s = count(st())
    if q.get("id") in s["done"]: print("이미 실행한 주문서:", q.get("id")); return
    for o in q.get("orders", []):
        if s["n"] >= MAX_ORDERS_PER_DAY: log("하루 주문 한도 초과, 중단"); break
        msg = "%s %s %s주 지정가 %s (%s)" % (o["side"], o["sym"], o["qty"], o["limit"], o.get("reason", ""))
        if dry: log("[미리보기] " + msg); continue
        try:
            no = us.order(o["sym"], o["side"], int(o["qty"]), float(o["limit"]), o.get("ex", "NAS"))
            s["n"] += 1; log("주문 성공 #%s %s" % (no, msg))
            rec(qid=q.get("id"), sym=o["sym"], ex=o.get("ex", "NAS"), side=o["side"], qty=int(o["qty"]), limit=float(o["limit"]), reason=o.get("reason", ""), odno=str(no), status="접수")
            tg("%s %s %s주 주문 접수 (지정가 $%s)\n이유: %s" % ("📈 매수" if o["side"] == "buy" else "📉 매도", o["sym"], o["qty"], o["limit"], o.get("reason", "-")))
        except Exception as e:
            log("주문 실패 %s -> %s" % (msg, e))
            rec(qid=q.get("id"), sym=o["sym"], ex=o.get("ex", "NAS"), side=o["side"], qty=int(o["qty"]), limit=float(o["limit"]), reason=o.get("reason", ""), odno="", status="실패", err=str(e)[:120])
            tg("⚠️ 주문 실패 %s %s %s주\n사유: %s" % (o["side"], o["sym"], o["qty"], str(e)[:120]))
    if not dry: s["done"].append(q.get("id")); s["done"] = s["done"][-50:]; save(s)

def flatten(dry):
    d = us.balance()
    for h in d.get("output1") or []:
        q = int(float(h.get("ovrs_cblc_qty") or 0))
        if q <= 0: continue
        sym = h["ovrs_pdno"]; ex = {"NASD": "NAS", "NYSE": "NYS", "AMEX": "AMS"}.get(h.get("ovrs_excg_cd"), "NAS")
        try: p, _ = us.price(sym, ex)
        except Exception as e: log("시세 실패 %s %s" % (sym, e)); continue
        lp = round(p * 0.98, 2)
        if dry: log("[미리보기] 청산 %s %s주 %.2f" % (sym, q, lp)); continue
        try:
            no = us.order(sym, "sell", q, lp, ex); log("청산 주문 #%s %s %s주 %.2f" % (no, sym, q, lp))
            rec(qid="flatten", sym=sym, ex=ex, side="sell", qty=q, limit=lp, reason="당일 청산", odno=str(no), status="접수")
            tg("🧹 당일 청산 매도 접수 %s %s주 (지정가 $%.2f)" % (sym, q, lp))
        except Exception as e:
            log("청산 실패 %s %s" % (sym, e)); tg("⚠️ 청산 실패 %s: %s" % (sym, str(e)[:100])); rec(qid="flatten", sym=sym, ex=ex, side="sell", qty=q, limit=lp, reason="당일 청산", odno="", status="실패", err=str(e)[:120])

def report():
    try: T = json.load(open(TRADES))
    except Exception: T = []
    today = datetime.date.today().isoformat()
    now = datetime.datetime.now()
    # 새벽에 실행되면 전날 밤부터의 기록도 포함
    from_ts = (now - datetime.timedelta(hours=14)).strftime("%Y-%m-%d %H:%M:%S")
    R = [t for t in T if t.get("ts", "") >= from_ts]
    lines = ["📋 모의 미국 단기매매 일일 요약 (%s)" % today, "주문 %d건 (체결 %d / 실패 %d)" % (len(R), sum(1 for t in R if t.get("status") in ("체결", "부분체결")), sum(1 for t in R if t.get("status") == "실패"))]
    for t in R[-15:]:
        px = ("$%.2f" % t["fill_price"]) if t.get("fill_price") else ("$%s 지정" % t.get("limit"))
        lines.append("- %s %s %s주 %s [%s]" % ("매수" if t["side"] == "buy" else "매도", t["sym"], t["qty"], px, t.get("status", "")))
    try:
        d = us.balance()
        hold = [h for h in (d.get("output1") or []) if int(float(h.get("ovrs_cblc_qty") or 0)) > 0]
        lines.append("남은 보유: " + (", ".join("%s %s주" % (h["ovrs_pdno"], int(float(h["ovrs_cblc_qty"]))) for h in hold) if hold else "없음"))
    except Exception:
        pass
    tg("\n".join(lines)); print("\n".join(lines))


if __name__ == "__main__":
    dry = "--dry" in sys.argv
    if "--report" in sys.argv: report()
    elif "--flatten" in sys.argv: flatten(dry)
    else: run_orders(dry)
