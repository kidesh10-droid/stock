# 미국 종목 스캐너(모의 전용): 일봉+현재가 요약을 stock-status 저장소에 올린다 (시장 데이터만, 계좌정보 없음)
import os, json, sys, time, datetime
import kis, status_push as sp

UNI = """NVDA TSLA AMD PLTR SOFI RIVN LCID COIN MARA RIOT HOOD SMCI AFRM UPST SOUN IONQ RKLB ACHR JOBY HIMS DKNG
PLUG NIO XPEV SNAP PINS ROKU U RBLX OPEN BBAI QUBT RGTI NU F AAL CCL UAL BAC INTC GME MSTR AAPL MSFT META AMZN
GOOGL NFLX AVGO MU ARM TQQQ SOXL TSLL SQQQ SOXS""".split()
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "us_excd.json")

def load_cache():
    try: return json.load(open(CACHE))
    except Exception: return {}

def daily(sym, excd):
    d = kis.get("/uapi/overseas-price/v1/quotations/dailyprice", "HHDFS76240000",
                {"AUTH": "", "EXCD": excd, "SYMB": sym, "GUBN": "0", "BYMD": "", "MODP": "1"})
    if d.get("rt_cd") != "0": return None
    rows = [r for r in (d.get("output2") or []) if r.get("clos")]
    return rows

def one(sym, cache):
    for ex in ([cache[sym]] if sym in cache else []) + [e for e in ("NAS", "NYS", "AMS") if cache.get(sym) != e]:
        try: rows = daily(sym, ex)
        except Exception: rows = None
        if rows:
            cache[sym] = ex
            return ex, rows
    return None, None

def feat(sym, ex, rows):
    allrows = rows[:60]
    rows = rows[:30]  # 최신순
    cl = [float(r["clos"]) for r in rows]; hi = [float(r["high"]) for r in rows]; lo = [float(r["low"]) for r in rows]
    vol = [int(float(r.get("tvol") or 0)) for r in rows]
    if len(cl) < 6: return None
    atr = sum((hi[i] - lo[i]) / cl[i] for i in range(min(10, len(cl)))) / min(10, len(cl)) * 100
    return {"sym": sym, "ex": ex, "last": cl[0], "d1": round((cl[0] / cl[1] - 1) * 100, 2), "d5": round((cl[0] / cl[5] - 1) * 100, 2),
            "d20": round((cl[0] / cl[min(20, len(cl) - 1)] - 1) * 100, 2), "atr10": round(atr, 2),
            "hi20": max(hi[:20]), "lo20": min(lo[:20]), "vol_ratio": round(vol[0] / (sum(vol[1:11]) / max(1, len(vol[1:11])) or 1), 2),
            "closes10": cl[:10][::-1], "date": rows[0].get("xymd"),
            "bars": [[r.get("xymd"), float(r.get("open") or r["clos"]), float(r.get("high") or r["clos"]), float(r.get("low") or r["clos"]), float(r["clos"]), int(float(r.get("tvol") or 0))] for r in allrows[::-1]]}

def main():
    cache = load_cache(); out = []
    for s in UNI:
        ex, rows = one(s, cache)
        if rows:
            f = feat(s, ex, rows)
            if f: out.append(f)
        else:
            print("건너뜀", s)
    os.makedirs(os.path.dirname(CACHE), exist_ok=True); json.dump(cache, open(CACHE, "w"))
    snap = {"updated": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"), "note": "일봉 기준(마지막 행=최근 거래일). 모의투자 분석용", "stocks": out}
    sp.ensure_repo()
    json.dump(snap, open(os.path.join(sp.REPO, "us_snapshot.json"), "w"), ensure_ascii=False)
    sp.run("git", "add", "us_snapshot.json"); sp.run("git", "commit", "-q", "-m", "us snapshot " + snap["updated"])
    r = sp.run("git", "push", "-q", "origin", "HEAD:main")
    print("종목 %d개 올림" % len(out) if r.returncode == 0 else "push 실패: " + r.stderr)

if __name__ == "__main__":
    main()
