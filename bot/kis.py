import os, sys, json, time, hashlib, requests
from dotenv import load_dotenv
load_dotenv()

if os.getenv("KIS_MODE") != "paper":
    sys.exit("KIS_MODE가 paper가 아닙니다. 모의투자 전용 모듈이라 중단합니다.")

BASE = "https://openapivts.koreainvestment.com:29443"
KEY = os.getenv("KIS_PAPER_APP_KEY", "").strip()
SEC = os.getenv("KIS_PAPER_APP_SECRET", "").strip()
CANO = os.getenv("KIS_PAPER_ACCOUNT_NO", "").strip()
PROD = os.getenv("KIS_PAPER_ACCOUNT_PROD", "").strip()
CACHE = ".token_cache.json"
FP = hashlib.sha256((KEY + SEC).encode()).hexdigest()[:16]
BAD_TOKEN = ("EGW00121", "EGW00123")
_last = [0.0]

def _wait():
    gap = 1.1 - (time.time() - _last[0])
    if gap > 0:
        time.sleep(gap)
    _last[0] = time.time()

def token(force=False):
    if not force:
        try:
            c = json.load(open(CACHE))
            if c.get("exp", 0) > time.time() + 300 and c.get("fp") == FP:
                return c["token"]
        except Exception:
            pass
    try:
        os.remove(CACHE)
    except Exception:
        pass
    r = requests.post(BASE + "/oauth2/tokenP", json={"grant_type": "client_credentials", "appkey": KEY, "appsecret": SEC}, timeout=15)
    if r.status_code != 200:
        raise RuntimeError("토큰 실패 %s %s" % (r.status_code, r.text[:200]))
    t = r.json()["access_token"]
    json.dump({"token": t, "exp": time.time() + 23 * 3600, "fp": FP}, open(CACHE, "w"))
    os.chmod(CACHE, 0o600)
    return t

def _headers(tr_id, force):
    return {"content-type": "application/json; charset=utf-8", "authorization": "Bearer " + token(force),
            "appkey": KEY, "appsecret": SEC, "tr_id": tr_id, "custtype": "P"}

def get(path, tr_id, params):
    force = False
    for attempt in range(2):
        _wait()
        r = requests.get(BASE + path, headers=_headers(tr_id, force), params=params, timeout=15)
        d = r.json()
        if d.get("msg_cd") in BAD_TOKEN and attempt == 0:
            force = True
            continue
        return d

def post(path, tr_id, body):
    force = False
    for attempt in range(2):
        _wait()
        r = requests.post(BASE + path, headers=_headers(tr_id, force), data=json.dumps(body), timeout=15)
        d = r.json()
        if d.get("msg_cd") in BAD_TOKEN and attempt == 0:
            force = True
            continue
        return d

def price(code):
    d = get("/uapi/domestic-stock/v1/quotations/inquire-price", "FHKST01010100",
            {"FID_COND_MRKT_DIV_CODE": "J", "FID_INPUT_ISCD": code})
    if d.get("rt_cd") != "0":
        raise RuntimeError("시세 실패: %s %s" % (d.get("msg_cd"), d.get("msg1")))
    return int(d["output"]["stck_prpr"])

def balance():
    d = get("/uapi/domestic-stock/v1/trading/inquire-balance", "VTTC8434R", {
        "CANO": CANO, "ACNT_PRDT_CD": PROD, "AFHR_FLPR_YN": "N", "OFL_YN": "",
        "INQR_DVSN": "02", "UNPR_DVSN": "01", "FUND_STTL_ICLD_YN": "N",
        "FNCG_AMT_AUTO_RDPT_YN": "N", "PRCS_DVSN": "00", "CTX_AREA_FK100": "", "CTX_AREA_NK100": ""})
    if d.get("rt_cd") != "0":
        raise RuntimeError("잔고 실패: %s %s" % (d.get("msg_cd"), d.get("msg1")))
    return d

def order(code, side, qty):
    """모의투자 시장가 주문. side는 'buy' 또는 'sell'."""
    tr = "VTTC0802U" if side == "buy" else "VTTC0801U"
    d = post("/uapi/domestic-stock/v1/trading/order-cash", tr, {
        "CANO": CANO, "ACNT_PRDT_CD": PROD, "PDNO": code,
        "ORD_DVSN": "01", "ORD_QTY": str(int(qty)), "ORD_UNPR": "0"})
    if d.get("rt_cd") != "0":
        raise RuntimeError("주문 실패: %s %s" % (d.get("msg_cd"), d.get("msg1")))
    return (d.get("output") or {}).get("ODNO")
