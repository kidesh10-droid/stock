# 안전장치: 중단 스위치 + 하루 한도. 모의/실전 어느 쪽에서든 같은 규칙을 씁니다. (신규 매수만 막고, 청산 매도는 항상 허용)
#   python safety.py status     현재 한도와 오늘 사용량
#   python safety.py stop 사유  중단 (신규 매수 차단)
#   python safety.py resume     중단 해제
import os, sys, json, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
try:
    from dotenv import load_dotenv
    load_dotenv(os.path.join(HERE, ".env"))
except Exception:
    pass
STOP_FILE = os.path.join(HERE, "STOP")
LIMITS_ENV = {"DAILY_MAX_LOSS_USD": 150.0, "MAX_DAILY_BUY_USD": 8000.0, "MAX_ORDERS_PER_DAY": 20, "MAX_ORDER_USD": 1000.0, "MAX_FAILS": 3, "MAX_OPEN_SYMBOLS": 10}
USAGE = os.path.join(HERE, "data", "safety_usage.json")


def lim(k):
    try: return type(LIMITS_ENV[k])(float(os.environ.get(k) or LIMITS_ENV[k]))
    except Exception: return LIMITS_ENV[k]


def stopped():
    """중단 사유(문자열) 또는 None. 현재 폴더의 STOP 파일도 인정(이전 방식 호환)."""
    for f in (STOP_FILE, "STOP"):
        if os.path.exists(f):
            try: return open(f, encoding="utf-8").read().strip() or "중단 스위치"
            except Exception: return "중단 스위치"
    return None


def trip(reason, notify=None):
    if not os.path.exists(STOP_FILE):
        open(STOP_FILE, "w", encoding="utf-8").write("%s (%s)" % (reason, datetime.datetime.now().strftime("%m-%d %H:%M")))
        if notify: notify("🛑 자동 중단: %s\n신규 매수만 막혔고, 청산 매도는 계속됩니다. 확인 후 해제: python safety.py resume" % reason)


def resume():
    for f in (STOP_FILE, "STOP"):
        if os.path.exists(f): os.remove(f)


def _usage():
    today = datetime.date.today().isoformat()
    try: u = json.load(open(USAGE))
    except Exception: u = {}
    if u.get("day") != today: u = {"day": today, "buy_usd": 0.0, "orders": 0, "fails": 0}
    return u


def _save(u):
    os.makedirs(os.path.dirname(USAGE), exist_ok=True); json.dump(u, open(USAGE, "w"))


def usage():
    return _usage()


def pre_buy(sym, qty, limit, open_syms=0, today_pnl=None):
    """신규 매수 허용 여부. (ok, 사유)"""
    r = stopped()
    if r: return False, "중단 스위치: " + r
    u = _usage(); amt = qty * limit
    if amt > lim("MAX_ORDER_USD"): return False, "1회 한도 $%d 초과 ($%.0f)" % (lim("MAX_ORDER_USD"), amt)
    if u["orders"] >= lim("MAX_ORDERS_PER_DAY"): return False, "하루 주문 %d회 한도" % lim("MAX_ORDERS_PER_DAY")
    if u["buy_usd"] + amt > lim("MAX_DAILY_BUY_USD"): return False, "하루 매수금액 $%d 한도 (오늘 $%.0f)" % (lim("MAX_DAILY_BUY_USD"), u["buy_usd"])
    if open_syms >= lim("MAX_OPEN_SYMBOLS"): return False, "동시 보유 %d종목 한도" % lim("MAX_OPEN_SYMBOLS")
    if today_pnl is not None and today_pnl <= -lim("DAILY_MAX_LOSS_USD"): return False, "하루 최대 손실 $%d 도달 (현재 %+.2f)" % (lim("DAILY_MAX_LOSS_USD"), today_pnl)
    return True, ""


def record(side, amt, ok):
    u = _usage()
    if ok:
        u["fails"] = 0; u["orders"] += 1
        if side == "buy": u["buy_usd"] += amt
    else: u["fails"] += 1
    _save(u); return u


def too_many_fails():
    return _usage()["fails"] >= lim("MAX_FAILS")


def main():
    a = sys.argv[1:] + ["status"]
    if a[0] == "stop": trip(" ".join(a[1:]) or "수동 중단"); print("중단됨:", stopped())
    elif a[0] == "resume": resume(); print("해제됨")
    else:
        u = _usage()
        print("중단 스위치:", stopped() or "꺼짐(정상)")
        for k in LIMITS_ENV: print("  %s = %s" % (k, lim(k)))
        print("오늘 사용: 주문 %d회, 매수 $%.0f, 연속 실패 %d" % (u["orders"], u["buy_usd"], u["fails"]))


if __name__ == "__main__":
    main()
