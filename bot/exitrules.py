"""매도 규칙 (국장·미장 공통, 모의 전용). 고정 익절 없음 — 오르는 동안 보유, 차트가 꺾이면 분할 매도.
 1) 손절: 평단 대비 -STOP% 이면 전량 (빠르게)
 2) 하락 확정: 현재가가 10일선 아래이거나 고점(매수 후 최고 종가) 대비 -TRAIL% 이면 남은 전량
 3) 하락 시작: 현재가가 5일선 아래로 내려오면 보유의 절반만 매도(분할 익절) — 딱 한 번
 4) 안전장치: 최대 MAX_DAYS 영업일 지나면 전량
 이동평균은 지난 종가들 + 현재가로 계산(당일 봉이 끝나기 전 값)."""
TRAIL = 4.0
MAX_DAYS = 10

def decide(hist, cur, avg, qty, half_done, days, peak, stop_pct, trend=True):
    """hist: 오늘 제외 종가 목록(오래된→최근). 반환 (None|'half'|'all', 수량, 사유)"""
    if avg <= 0 or cur <= 0 or qty <= 0:
        return None, 0, ""
    pnl = cur / avg - 1
    if pnl <= -stop_pct / 100.0:
        return "all", qty, "손절 %.1f%%" % (pnl * 100)
    if not trend or len(hist) < 9:
        return None, 0, ""
    ma5 = (sum(hist[-4:]) + cur) / 5.0
    ma10 = (sum(hist[-9:]) + cur) / 10.0
    if peak > 0 and cur <= peak * (1 - TRAIL / 100.0):
        return "all", qty, "고점 대비 -%.0f%% 하락 (수익 %+.1f%%)" % (TRAIL, pnl * 100)
    if cur < ma10:
        return "all", qty, "10일선 이탈 (수익 %+.1f%%)" % (pnl * 100)
    if days >= MAX_DAYS:
        return "all", qty, "보유 %d일 경과" % days
    if cur < ma5 and not half_done:
        if qty >= 2:
            return "half", qty // 2, "5일선 이탈, 절반 분할 매도 (수익 %+.1f%%)" % (pnl * 100)
        return "all", qty, "5일선 이탈 (수익 %+.1f%%)" % (pnl * 100)
    return None, 0, ""
