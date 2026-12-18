# 텔레그램 알림 (토큰/채팅ID는 ~/bot/.env 에만 저장). 실패해도 매매에는 영향 없음.
import os
import requests
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))


def send(text):
    tok = os.getenv("TG_BOT_TOKEN", "").strip()
    cid = os.getenv("TG_CHAT_ID", "").strip()
    if not tok or not cid:
        return False
    try:
        r = requests.post("https://api.telegram.org/bot%s/sendMessage" % tok,
                          data={"chat_id": cid, "text": text[:3500]}, timeout=8)
        return r.ok
    except Exception:
        return False  # 예외 메시지에 토큰이 섞일 수 있어 내용은 출력하지 않음
