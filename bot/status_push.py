# 모의투자 상태를 stock-status 저장소(공개)에 올린다. 계좌번호/키는 절대 포함하지 않는다.
import os, re, json, glob, subprocess, datetime, sys
import kis

REPO = os.path.expanduser("~/status-repo")
URL = "git@github-status:kidesh10-droid/stock-status.git"
HERE = os.path.dirname(os.path.abspath(__file__))

def run(*a):
    return subprocess.run(a, cwd=REPO, capture_output=True, text=True)

def ensure_repo():
    if not os.path.isdir(os.path.join(REPO, ".git")):
        r = subprocess.run(["git", "clone", URL, REPO], capture_output=True, text=True)
        if r.returncode: raise RuntimeError(r.stderr)
        run("git", "config", "user.name", "kis-server"); run("git", "config", "user.email", "kis-server@users.noreply.github.com")
    run("git", "pull", "--rebase", "-q")

def clean(s):
    return re.sub(r"\d{8,}", "********", s)

def tail_log(n=40):
    fs = sorted(glob.glob(os.path.join(HERE, "logs", "bot-*.log")))
    if not fs: return []
    with open(fs[-1], encoding="utf-8", errors="ignore") as f:
        return [clean(x.rstrip()) for x in f.readlines()[-n:]]

def build():
    d = kis.balance()
    hold = []
    for h in d.get("output1") or []:
        q = int(h.get("hldg_qty") or 0)
        if q <= 0: continue
        hold.append({"code": h["pdno"], "name": h["prdt_name"], "qty": q,
                     "avg": float(h["pchs_avg_pric"]), "price": int(h["prpr"]),
                     "pnl": int(h["evlu_pfls_amt"]), "pct": float(h["evlu_pfls_rt"])})
    o2 = (d.get("output2") or [{}])[0]
    us_h = []
    try:
        import us
        for h in us.balance().get("output1") or []:
            q = int(float(h.get("ovrs_cblc_qty") or 0))
            if q > 0:
                us_h.append({"sym": h["ovrs_pdno"], "name": h.get("ovrs_item_name", ""), "qty": q, "avg": float(h.get("pchs_avg_pric") or 0),
                             "price": float(h.get("now_pric2") or 0), "pnl": float(h.get("frcr_evlu_pfls_amt") or 0), "pct": float(h.get("evlu_pfls_rt") or 0)})
    except Exception as e:
        print("미국 잔고 생략:", e)
    ul = []
    try:
        with open(os.path.join(HERE, "logs", "us_exec.log"), encoding="utf-8", errors="ignore") as f:
            ul = [clean(x.rstrip()) for x in f.readlines()[-40:]]
    except Exception:
        pass
    return {"us": us_h, "us_log": ul, "updated": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"), "mode": "paper",
            "cash": int(o2.get("dnca_tot_amt") or 0), "total": int(o2.get("tot_evlu_amt") or 0),
            "pnl": int(o2.get("evlu_pfls_smtl_amt") or 0), "holdings": hold, "log": tail_log()}

def main():
    ensure_repo()
    st = build()
    with open(os.path.join(REPO, "status.json"), "w", encoding="utf-8") as f:
        json.dump(st, f, ensure_ascii=False, indent=1)
    try:
        tp = os.path.join(HERE, "data", "us_trades.json"); T = json.load(open(tp))
        try:
            import us as _us
            F = _us.fills()
            for t in T:
                f = F.get((t.get("odno") or "").lstrip("0"))
                if f:
                    t["fill_qty"] = f["qty"]; t["fill_price"] = f["price"]
                    t["status"] = "체결" if f["qty"] and f["qty"] >= t["qty"] else ("부분체결" if f["qty"] else (f["status"] or t["status"]))
                    if f["qty"] and not t.get("notified"):
                        t["notified"] = True
                        try:
                            import notify
                            notify.send("✅ 체결 %s %s %s주 @ $%.2f" % ("매수" if t["side"] == "buy" else "매도", t["sym"], f["qty"], f["price"]))
                        except Exception:
                            pass
            json.dump(T, open(tp, "w"), ensure_ascii=False)
        except Exception as e:
            print("체결 조회 생략:", e)
        json.dump(T[-300:], open(os.path.join(REPO, "trades.json"), "w"), ensure_ascii=False)
    except Exception:
        pass
    hp = os.path.join(REPO, "history.json")
    try: hist = json.load(open(hp))
    except Exception: hist = []
    hist.append([st["updated"], st["total"]]); hist = hist[-4000:]
    json.dump(hist, open(hp, "w"))
    run("git", "add", "status.json", "history.json")
    if os.path.exists(os.path.join(REPO, "trades.json")): run("git", "add", "trades.json")
    if run("git", "diff", "--cached", "--quiet").returncode == 0:
        print("변경 없음"); return
    run("git", "commit", "-q", "-m", "status " + st["updated"])
    r = run("git", "push", "-q", "origin", "HEAD:main")
    print("올림" if r.returncode == 0 else "push 실패: " + r.stderr)

if __name__ == "__main__":
    main()
