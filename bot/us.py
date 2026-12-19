# 미국주식 모의투자 도구 (모의 전용, 지정가만 가능). 사용:
#   python us.py price AAPL
#   python us.py bal
#   python us.py buy AAPL 1          (미리보기)   /  python us.py buy AAPL 1 --live  (모의 주문 전송)
#   python us.py sell AAPL 1 --live
import sys, os
import kis

MAX_USD = 500          # 1회 주문 최대 금액(달러) 안전장치
EXCH = {"NAS": "NASD", "NYS": "NYSE", "AMS": "AMEX"}

def _excd(sym):
    return os.environ.get("US_EXCD", "NAS")   # 기본 나스닥. NYSE 종목은 US_EXCD=NYS

def price(sym, excd=None):
    d = kis.get("/uapi/overseas-price/v1/quotations/price", "HHDFS00000300",
                {"AUTH": "", "EXCD": excd or _excd(sym), "SYMB": sym})
    if d.get("rt_cd") != "0":
        raise RuntimeError("시세 실패: %s %s" % (d.get("msg_cd"), d.get("msg1")))
    o = d["output"]
    return float(o.get("last") or 0), o

def balance():
    d = kis.get("/uapi/overseas-stock/v1/trading/inquire-balance", "VTTS3012R", {
        "CANO": kis.CANO, "ACNT_PRDT_CD": kis.PROD, "OVRS_EXCG_CD": "NASD", "TR_CRCY_CD": "USD",
        "CTX_AREA_FK200": "", "CTX_AREA_NK200": ""})
    if d.get("rt_cd") != "0":
        raise RuntimeError("잔고 실패: %s %s" % (d.get("msg_cd"), d.get("msg1")))
    return d

def fills(days=3):
    """모의 해외주식 주문체결내역 (실패해도 빈 목록). 반환: {주문번호: {qty, price, status}}"""
    import datetime
    end = datetime.date.today(); st = end - datetime.timedelta(days=days)
    d = kis.get("/uapi/overseas-stock/v1/trading/inquire-ccnl", "VTTS3035R", {
        "CANO": kis.CANO, "ACNT_PRDT_CD": kis.PROD, "PDNO": "%", "ORD_STRT_DT": st.strftime("%Y%m%d"),
        "ORD_END_DT": end.strftime("%Y%m%d"), "SLL_BUY_DVSN": "00", "CCLD_NCCS_DVSN": "00", "OVRS_EXCG_CD": "%",
        "SORT_SQN": "DS", "ORD_DT": "", "ORD_GNO_BRNO": "", "ODNO": "", "CTX_AREA_NK200": "", "CTX_AREA_FK200": ""})
    out = {}
    if d.get("rt_cd") != "0":
        return out
    for r in d.get("output") or []:
        no = (r.get("odno") or "").lstrip("0")
        if not no: continue
        out[no] = {"qty": int(float(r.get("ft_ccld_qty") or 0)), "price": float(r.get("ft_ccld_unpr3") or 0),
                   "ord_qty": int(float(r.get("ft_ord_qty") or 0)), "status": r.get("prcs_stat_name") or ""}
    return out

def order(sym, side, qty, limit_price, excd=None):
    if side == "buy":
        import safety
        r = safety.stopped()
        if r: raise RuntimeError("중단 스위치로 신규 매수가 막혔습니다: " + r)
    if side == "buy" and qty * limit_price > MAX_USD:  # 청산(매도)은 한도 예외
        raise RuntimeError("1회 주문 한도(%d달러) 초과" % MAX_USD)
    ex = EXCH[excd or _excd(sym)]
    tr = "VTTT1002U" if side == "buy" else "VTTT1001U"
    body = {"CANO": kis.CANO, "ACNT_PRDT_CD": kis.PROD, "OVRS_EXCG_CD": ex, "PDNO": sym,
            "ORD_QTY": str(int(qty)), "OVRS_ORD_UNPR": "%.2f" % limit_price,
            "ORD_SVR_DVSN_CD": "0", "ORD_DVSN": "00"}
    if side == "sell":
        body["SLL_TYPE"] = "00"
    d = kis.post("/uapi/overseas-stock/v1/trading/order", tr, body)
    print("응답:", d.get("rt_cd"), d.get("msg_cd"), d.get("msg1"))
    if d.get("rt_cd") != "0":
        raise RuntimeError("주문 실패: %s %s" % (d.get("msg_cd"), d.get("msg1")))
    return (d.get("output") or {}).get("ODNO")

def main():
    a = sys.argv[1:]
    if not a: print(__doc__); return
    cmd = a[0]
    if cmd == "price":
        p, o = price(a[1]); print(a[1], "현재가", p, "달러 (전일 %s, 거래량 %s)" % (o.get("base"), o.get("tvol")))
    elif cmd == "bal":
        d = balance()
        for h in d.get("output1") or []:
            print(h.get("ovrs_pdno"), h.get("ovrs_item_name"), "수량", h.get("ovrs_cblc_qty"), "평단", h.get("pchs_avg_pric"), "현재", h.get("now_pric2"), "손익", h.get("frcr_evlu_pfls_amt"))
        o2 = d.get("output2") or {}
        print("합계:", o2 if o2 else "(없음)")
    elif cmd in ("buy", "sell"):
        sym, qty = a[1], int(a[2]); live = "--live" in a
        p, _ = price(sym)
        lp = round(p * (1.01 if cmd == "buy" else 0.99), 2)   # 체결 잘 되도록 현재가 ±1% 지정가
        print("[%s] %s %s주 지정가 %.2f달러 (현재가 %.2f) %s" % ("모의", cmd, qty, lp, p, "→ 전송" if live else "→ 미리보기(전송 안 함)"))
        if live:
            print("주문번호:", order(sym, cmd, qty, lp))
    else:
        print(__doc__)

if __name__ == "__main__":
    main()
