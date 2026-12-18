"""대시보드 서버: 정적 페이지 + 시세 API(/api/chart, /api/search).
국내 종목(6자리 코드)은 한국투자증권 API로, 그 밖의 종목은 서버가 직접 야후에서 받아 같은 형식으로 돌려줍니다.
증권사 키는 서버(.env)에만 있고 브라우저로 나가지 않습니다."""
import os, sys, re, time, json, csv, hmac, threading, datetime as dt
import requests
from flask import Flask, request, Response

BOT_DIR = os.environ.get("BOT_DIR", "/root/bot")
from dotenv import load_dotenv  # noqa: E402
load_dotenv(os.path.join(BOT_DIR, ".env"))
DASH_DIR = os.environ.get("DASH_DIR", "/root/dash")
HOST = os.environ.get("DASH_HOST", "127.0.0.1")
PORT = int(os.environ.get("DASH_PORT", "8080"))
USER = os.environ.get("DASH_USER", "admin")
PASS = os.environ.get("DASH_PASS", "")
if not PASS:
    sys.exit("DASH_PASS가 비어 있습니다. .env에 DASH_PASS를 넣어 주세요.")

os.chdir(BOT_DIR)
sys.path.insert(0, BOT_DIR)
import kis  # noqa: E402  (BOT_DIR의 .env를 읽음, 모의투자 전용)

app = Flask(__name__)
KLOCK = threading.Lock()
CACHE = {}
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36"
OK_RANGE = re.compile(r"^(1d|5d|1mo|3mo|6mo|1y|2y|5y|10y|max)$")
OK_INT = re.compile(r"^(1m|2m|5m|15m|30m|60m|1d)$")
OK_SYM = re.compile(r"^[A-Za-z0-9.\-=^]{1,15}$")
KR_SYM = re.compile(r"^(\d{6})(\.K[SQ])?$")
DAYS = {"1d": 45, "5d": 7, "1mo": 31, "3mo": 93, "6mo": 186, "1y": 370, "2y": 735, "5y": 1830, "10y": 3660, "max": 3660}
DAILY_PATH = "/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice"
PRICE_PATH = "/uapi/domestic-stock/v1/quotations/inquire-price"


def cached(key, ttl, fn):
    now = time.time()
    hit = CACHE.get(key)
    if hit and now - hit[0] < ttl:
        return hit[1]
    val = fn()
    CACHE[key] = (now, val)
    return val


def kis_call(path, tr, params):
    with KLOCK:
        d = {}
        for _ in range(3):
            d = kis.get(path, tr, params)
            if d.get("msg_cd") == "EGW00201":
                time.sleep(1.5)
                continue
            return d
        return d


def kr_price(code):
    def go():
        d = kis_call(PRICE_PATH, "FHKST01010100", {"FID_COND_MRKT_DIV_CODE": "J", "FID_INPUT_ISCD": code})
        if d.get("rt_cd") != "0":
            raise RuntimeError("%s %s" % (d.get("msg_cd"), d.get("msg1")))
        o = d["output"]
        p = float(o["stck_prpr"])
        prev = float(o.get("stck_sdpr") or 0)
        if prev <= 0:
            prev = p
        return p, prev
    return cached(("p", code), 20, go)


def _fetch_range(code, start, end):
    rows = {}
    cur = end
    for _ in range(45):
        if cur < start:
            break
        d = kis_call(DAILY_PATH, "FHKST03010100", {
            "FID_COND_MRKT_DIV_CODE": "J", "FID_INPUT_ISCD": code,
            "FID_INPUT_DATE_1": start.strftime("%Y%m%d"), "FID_INPUT_DATE_2": cur.strftime("%Y%m%d"),
            "FID_PERIOD_DIV_CODE": "D", "FID_ORG_ADJ_PRC": "0"})
        if d.get("rt_cd") != "0":
            raise RuntimeError("%s %s" % (d.get("msg_cd"), d.get("msg1")))
        out = [r for r in (d.get("output2") or []) if r.get("stck_bsop_date")]
        if not out:
            break
        for r in out:
            rows[r["stck_bsop_date"]] = {k: r[k] for k in ("stck_bsop_date", "stck_oprc", "stck_hgpr", "stck_lwpr", "stck_clpr", "acml_vol")}
        od = dt.datetime.strptime(min(r["stck_bsop_date"] for r in out), "%Y%m%d").date()
        if od <= start:
            break
        cur = od - dt.timedelta(days=1)
    return rows


def _read_csv(path):
    rows = {}
    if os.path.exists(path):
        try:
            for r in csv.DictReader(open(path)):
                rows[r["date"]] = {"stck_bsop_date": r["date"], "stck_oprc": r["open"], "stck_hgpr": r["high"],
                                   "stck_lwpr": r["low"], "stck_clpr": r["close"], "acml_vol": r["volume"]}
        except Exception:
            rows = {}
    return rows


def _write_csv(path, rows):
    tmp = path + ".tmp"
    with open(tmp, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["date", "open", "high", "low", "close", "volume"])
        for k in sorted(rows):
            r = rows[k]
            w.writerow([k, r["stck_oprc"], r["stck_hgpr"], r["stck_lwpr"], r["stck_clpr"], r["acml_vol"]])
    os.replace(tmp, path)


def kr_daily(code, days):
    """저장해 둔 일봉(data/daily_코드.csv)을 먼저 쓰고, 최근 구간만 증권사 API로 보충합니다."""
    def go():
        end = dt.date.today()
        start = end - dt.timedelta(days=days)
        path = os.path.join(BOT_DIR, "data", "daily_%s.csv" % code)
        rows = _read_csv(path)
        if rows:
            first = dt.datetime.strptime(min(rows), "%Y%m%d").date()
            last = dt.datetime.strptime(max(rows), "%Y%m%d").date()
            if first <= start + dt.timedelta(days=10):
                rows.update(_fetch_range(code, last, end))
            else:
                rows.update(_fetch_range(code, start, end))
        else:
            rows = _fetch_range(code, start, end)
        if rows:
            try:
                os.makedirs(os.path.dirname(path), exist_ok=True)
                _write_csv(path, rows)
            except Exception as e:
                print("일봉 저장 실패:", str(e)[:80])
        sk = start.strftime("%Y%m%d")
        return [rows[k] for k in sorted(rows) if k >= sk]
    return cached(("d", code, days), 300, go)


def kr_chart(sym, code, rng, interval):
    p, prev = kr_price(code)
    days = DAYS[rng] if interval == "1d" else 45
    rows = kr_daily(code, days)
    if not rows:
        raise RuntimeError("일봉 없음")
    ts, o, h, l, c, v = [], [], [], [], [], []
    for r in rows:
        ts.append(int(dt.datetime.strptime(r["stck_bsop_date"], "%Y%m%d").replace(tzinfo=dt.timezone.utc).timestamp()))
        o.append(float(r["stck_oprc"])); h.append(float(r["stck_hgpr"])); l.append(float(r["stck_lwpr"]))
        c.append(float(r["stck_clpr"])); v.append(float(r["acml_vol"]))
    meta = {"symbol": sym, "currency": "KRW", "exchangeName": "KRX", "regularMarketPrice": p,
            "chartPreviousClose": prev, "previousClose": prev, "dataSource": "KIS"}
    return {"chart": {"result": [{"meta": meta, "timestamp": ts, "indicators": {"quote": [
        {"open": o, "high": h, "low": l, "close": c, "volume": v}]}}], "error": None}}


def yahoo(path):
    def go():
        for host in ("query1.finance.yahoo.com", "query2.finance.yahoo.com"):
            try:
                r = requests.get("https://" + host + path, headers={"user-agent": UA, "accept": "application/json"}, timeout=8)
                if r.status_code == 200:
                    return r.text
            except Exception:
                pass
        return None
    return cached(("y", path), 20, go)


FAILS = {}          # ip -> [실패 시각...]
GFAILS = []         # 전체 실패 시각
FAIL_WINDOW = 600   # 10분
FAIL_PER_IP = 6
FAIL_GLOBAL = 40


def client_ip():
    """Tailscale Funnel 같은 프록시 뒤에서는 X-Forwarded-For 의 첫 값이 실제 접속자"""
    if request.remote_addr in ("127.0.0.1", "::1"):
        x = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        if x: return x
    return request.remote_addr or "?"


def same_origin_ok():
    org = request.headers.get("Origin")
    if not org: return True
    oh = org.split("://", 1)[-1]
    return oh in {request.host, request.headers.get("X-Forwarded-Host", "")}


@app.before_request
def auth():
    if request.path == "/health":
        return None
    now = time.time()
    ip = client_ip()
    GFAILS[:] = [t for t in GFAILS if now - t < FAIL_WINDOW]
    FAILS[ip] = [t for t in FAILS.get(ip, []) if now - t < FAIL_WINDOW]
    if len(FAILS[ip]) >= FAIL_PER_IP or len(GFAILS) >= FAIL_GLOBAL:
        return Response("로그인 시도가 너무 많습니다. 10분 뒤에 다시 시도해 주세요", 429, {"Retry-After": "600"})
    a = request.authorization
    ok = a and a.type == "basic" and hmac.compare_digest(a.username or "", USER) and hmac.compare_digest(a.password or "", PASS)
    if not ok:
        if a:  # 비밀번호를 입력했는데 틀린 경우만 실패로 센다 (처음 로그인창이 뜨는 요청은 제외)
            FAILS[ip].append(now); GFAILS.append(now); time.sleep(1.0)
        return Response("로그인이 필요합니다", 401, {"WWW-Authenticate": 'Basic realm="dashboard"'})
    FAILS.pop(ip, None)


@app.after_request
def sec_headers(r):
    r.headers.setdefault("X-Content-Type-Options", "nosniff")
    r.headers.setdefault("X-Frame-Options", "DENY")
    r.headers.setdefault("Referrer-Policy", "no-referrer")
    return r


@app.route("/health")
def health():
    return "ok"


def jresp(obj, status=200):
    return Response(json.dumps(obj, ensure_ascii=False), status, {"content-type": "application/json; charset=utf-8", "cache-control": "no-store"})


@app.route("/api/chart")
def api_chart():
    s = request.args.get("s", "")
    rng = request.args.get("range", "1d")
    interval = request.args.get("interval", "5m")
    if not OK_SYM.match(s) or not OK_RANGE.match(rng) or not OK_INT.match(interval):
        return jresp({"error": "bad request"}, 400)
    m = KR_SYM.match(s)
    if m:
        try:
            return jresp(kr_chart(s, m.group(1), rng, interval))
        except Exception as e:
            print("KIS 실패, 야후로 대체:", s, str(e)[:120])
    ry = rng if rng in ("1d", "5d", "1mo", "3mo", "6mo", "1y", "2y", "5y", "10y", "max") else "1d"
    t = yahoo("/v8/finance/chart/%s?interval=%s&range=%s" % (requests.utils.quote(s, safe=""), interval, ry))
    if t:
        return Response(t, 200, {"content-type": "application/json; charset=utf-8", "cache-control": "no-store"})
    return jresp({"error": "upstream failed"}, 502)


@app.route("/api/search")
def api_search():
    q = request.args.get("q", "")[:40]
    if not q:
        return jresp({"error": "bad request"}, 400)
    t = yahoo("/v1/finance/search?q=%s&quotesCount=8&newsCount=0&lang=ko-KR&region=KR" % requests.utils.quote(q))
    if t:
        return Response(t, 200, {"content-type": "application/json; charset=utf-8", "cache-control": "no-store"})
    return jresp({"error": "upstream failed"}, 502)


# ---------------- 수동 모의 거래 ----------------
EXMAP = {"NMS": "NAS", "NGM": "NAS", "NCM": "NAS", "NYQ": "NYS", "ASE": "AMS", "PCX": "AMS", "BTS": "AMS"}
MAN_COUNT = {"day": "", "n": 0}
MAN_MAX_PER_DAY = 50
MAN_MAX_USD = 1000
MAN_MAX_KRW = 1000000


def need_paper_header():
    """다른 사이트에서 몰래 보내는 요청(CSRF) 차단: 직접 만든 헤더와 같은 출처만 허용"""
    if request.headers.get("X-Paper") != "1":
        return jresp({"error": "허용되지 않은 요청"}, 403)
    if not same_origin_ok():
        return jresp({"error": "허용되지 않은 출처"}, 403)
    return None


def load_bot():
    import us, us_exec, status_push  # noqa: E402  (~/bot 에 복사된 모듈)
    return us, us_exec, status_push


@app.route("/api/paper/search")
def paper_search():
    q = request.args.get("q", "").strip()[:30]
    if not q:
        return jresp({"items": []})
    items, seen = [], set()

    def add(sym, name, ex, mk):
        k = (sym, mk)
        if k not in seen:
            seen.add(k)
            items.append({"sym": sym, "name": name, "ex": ex, "market": mk})
    t = yahoo("/v1/finance/search?q=%s&quotesCount=10&newsCount=0&lang=ko-KR&region=KR" % requests.utils.quote(q))
    try:
        for it in (json.loads(t).get("quotes") or []) if t else []:
            sym, ex = it.get("symbol", ""), it.get("exchange", "")
            if it.get("quoteType") not in ("EQUITY", "ETF"):
                continue
            nm = it.get("shortname") or it.get("longname") or sym
            m = re.match(r"^(\d{6})\.K[SQ]$", sym)
            if m:
                add(m.group(1), nm, "KRX", "KR")
            elif ex in EXMAP:
                add(sym, nm, EXMAP[ex], "US")
    except Exception:
        pass
    if re.match(r"^\d{6}$", q):
        add(q, "국내 종목코드 " + q, "KRX", "KR")
    elif re.match(r"^[A-Za-z][A-Za-z.\-]{0,5}$", q):
        add(q.upper(), "티커 직접 입력 (거래소 자동 확인)", "AUTO", "US")
    return jresp({"items": items[:10]})


@app.route("/api/paper/quote")
def paper_quote():
    sym = request.args.get("sym", "").strip().upper()
    mk = request.args.get("market", "US")
    ex = request.args.get("ex", "AUTO")
    if not re.match(r"^[A-Z0-9.\-]{1,10}$", sym):
        return jresp({"error": "종목 형식이 올바르지 않습니다"}, 400)
    try:
        us, _, _ = load_bot()
        with KLOCK:
            if mk == "KR":
                return jresp({"sym": sym, "market": "KR", "ex": "KRX", "last": kis.price(sym), "prev": None})
            cand = [ex] if ex in ("NAS", "NYS", "AMS") else ["NAS", "NYS", "AMS"]
            last_err = None
            for e in cand:
                try:
                    p, o = us.price(sym, e)
                    if p > 0:
                        return jresp({"sym": sym, "market": "US", "ex": e, "last": p, "prev": float(o.get("base") or 0) or None})
                except Exception as err:
                    last_err = err
            return jresp({"error": "시세를 찾지 못했습니다: %s" % last_err}, 404)
    except Exception as e:
        return jresp({"error": str(e)[:160]}, 500)


@app.route("/api/paper/live")
def paper_live():
    try:
        _, _, sp = load_bot()
        with KLOCK:
            st = sp.build()
        try:
            T = json.load(open(os.path.join(BOT_DIR, "data", "us_trades.json")))
        except Exception:
            T = []
        return jresp({"d": st, "trades": T[-80:]})
    except Exception as e:
        return jresp({"error": str(e)[:160]}, 500)


@app.route("/api/paper/order", methods=["POST"])
def paper_order():
    bad = need_paper_header()
    if bad:
        return bad
    b = request.get_json(silent=True) or {}
    sym = str(b.get("sym", "")).strip().upper()
    mk, side, ex = b.get("market"), b.get("side"), b.get("ex", "NAS")
    try:
        qty = int(b.get("qty"))
    except Exception:
        return jresp({"error": "수량을 확인해 주세요"}, 400)
    if mk not in ("US", "KR") or side not in ("buy", "sell") or not (1 <= qty <= 100000) or not re.match(r"^[A-Z0-9.\-]{1,10}$", sym):
        return jresp({"error": "주문 정보가 올바르지 않습니다"}, 400)
    if os.path.exists(os.path.join(BOT_DIR, "STOP")):
        return jresp({"error": "STOP 파일이 있어 주문이 막혀 있습니다"}, 423)
    today = dt.date.today().isoformat()
    if MAN_COUNT["day"] != today:
        MAN_COUNT["day"], MAN_COUNT["n"] = today, 0
    if MAN_COUNT["n"] >= MAN_MAX_PER_DAY:
        return jresp({"error": "하루 수동 주문 한도(%d건)를 넘었습니다" % MAN_MAX_PER_DAY}, 429)
    try:
        us, us_exec, _ = load_bot()
        with KLOCK:
            if mk == "US":
                if ex not in ("NAS", "NYS", "AMS"):
                    return jresp({"error": "거래소 정보가 없습니다. 종목을 다시 선택해 주세요"}, 400)
                limit = float(b.get("limit") or 0)
                if limit <= 0:
                    return jresp({"error": "지정가를 입력해 주세요 (모의투자는 지정가만 가능)"}, 400)
                if qty * limit > MAN_MAX_USD:
                    return jresp({"error": "1회 주문 한도 %d달러를 넘었습니다" % MAN_MAX_USD}, 400)
                us.MAX_USD = MAN_MAX_USD
                no = us.order(sym, side, qty, limit, ex)
            else:
                if not re.match(r"^\d{6}$", sym):
                    return jresp({"error": "국내 종목코드는 6자리입니다"}, 400)
                px = kis.price(sym)
                if qty * px > MAN_MAX_KRW:
                    return jresp({"error": "1회 주문 한도 %s원을 넘었습니다" % format(MAN_MAX_KRW, ",")}, 400)
                limit = 0.0
                no = kis.order(sym, side, qty)
        MAN_COUNT["n"] += 1
        us_exec.rec(qid="manual", sym=sym, ex=("KRX" if mk == "KR" else ex), side=side, qty=qty, limit=limit,
                    reason="수동 주문", odno=str(no), status="접수")
        us_exec.log("수동 주문 성공 #%s %s %s %s주" % (no, side, sym, qty))
        return jresp({"ok": True, "odno": str(no)})
    except Exception as e:
        try:
            us_exec.rec(qid="manual", sym=sym, ex=("KRX" if mk == "KR" else ex), side=side, qty=qty, limit=float(b.get("limit") or 0),
                        reason="수동 주문", odno="", status="실패", err=str(e)[:120])
        except Exception:
            pass
        return jresp({"error": str(e)[:200]}, 400)


def page(name):
    p = os.path.join(DASH_DIR, name)
    if not os.path.isfile(p):
        return Response("not found", 404)
    html = open(p, encoding="utf-8").read()
    tag = "<script>window.SERVER_MODE=1;</script>"
    html = html.replace("</head>", tag + "</head>", 1) if "</head>" in html else tag + html
    return Response(html, 200, {"content-type": "text/html; charset=utf-8", "cache-control": "no-store"})


try:
    from vid.api import bp as vid_bp  # 영상 만들기 탭용 API (~/bot/vid 가 있을 때만)
    app.register_blueprint(vid_bp)
except Exception as _e:  # noqa: BLE001
    print("영상 API 미적용:", _e)


@app.route("/")
@app.route("/index.html")
def index():
    return page("index.html")


@app.route("/video.html")
@app.route("/video")
def video_page():
    return page("video.html")


@app.route("/orders.html")
def orders():
    return page("orders.html")


if __name__ == "__main__":
    print("대시보드 서버 시작: http://%s:%d (모의투자 시세 모드)" % (HOST, PORT))
    app.run(host=HOST, port=PORT, threaded=True)
