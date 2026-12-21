"""지금 즉시 국장 모의 매수 1회 (눌림목 반등 신호 종목, 모의 주문만)."""
import sys
sys.argv.append("--live")
import trader, guard
cand, last = trader.signals()
print("데이터 기준일:", last, "/ 신호 종목:", cand if cand else "없음")
trader.tg("⚡ [국장 모의] 즉시 실행: 신호 %d개 %s" % (len(cand), ", ".join(cand) if cand else "없음"))
if cand:
    s = trader.load_state()
    s["pending"] = cand
    s["bought_date"] = ""
    trader.do_buys(s)
    print("매수 시도 완료. 로그: ~/bot/ 의 guard 로그 또는 텔레그램 확인")
else:
    print("신호 종목이 없어 매수하지 않았습니다.")
