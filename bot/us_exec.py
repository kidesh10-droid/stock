# 주문서(queue/us_orders.json)를 받아 모의 주문을 실행한다. 모의 전용.
#   python us_exec.py            : 새 주문서가 있으면 실행
#   python us_exec.py --flatten  : 보유 전량 청산(당일 마감용)
#   python us_exec.py --dry      : 전송 없이 미리보기
import os, sys, json, subprocess, datetime
import kis, us

HERE = os.path.dirname(os.path.abspath(__file__))
QFILE = os.path.expanduser("~/dash/bot/queue/us_orders.json")
STATE = os.path.join(HERE, "data", "us_exec_state.json")
LOG = os.path.join(HERE, "logs", "us_exec.log")
TRADES = os.path.join(HERE, "data", "us_trades.json")
MAX_ORDERS_PER_DAY = 20
MAX_USD_PER_ORDER = 1000
us.MAX_USD = MAX_USD_PER_ORDER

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
        except Exception as e:
            log("주문 실패 %s -> %s" % (msg, e))
            rec(qid=q.get("id"), sym=o["sym"], ex=o.get("ex", "NAS"), side=o["side"], qty=int(o["qty"]), limit=float(o["limit"]), reason=o.get("reason", ""), odno="", status="실패", err=str(e)[:120])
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
        except Exception as e:
            log("청산 실패 %s %s" % (sym, e)); rec(qid="flatten", sym=sym, ex=ex, side="sell", qty=q, limit=lp, reason="당일 청산", odno="", status="실패", err=str(e)[:120])

if __name__ == "__main__":
    dry = "--dry" in sys.argv
    flatten(dry) if "--flatten" in sys.argv else run_orders(dry)
