# 텔레그램 연결 설정: 토큰은 화면에 보이지 않게 입력받아 ~/bot/.env 에만 저장합니다.
import os, sys, getpass, requests

HERE = os.path.dirname(os.path.abspath(__file__))
ENV = os.path.join(HERE, ".env")


def set_env(key, val):
    lines = open(ENV, encoding="utf-8").read().splitlines() if os.path.exists(ENV) else []
    lines = [l for l in lines if not l.startswith(key + "=")]
    lines.append("%s=%s" % (key, val))
    open(ENV, "w", encoding="utf-8").write("\n".join(lines) + "\n")
    os.chmod(ENV, 0o600)


tok = getpass.getpass("BotFather에서 받은 토큰을 붙여 넣으세요 (화면에 안 보입니다): ").strip()
r = requests.get("https://api.telegram.org/bot%s/getMe" % tok, timeout=10)
if not r.ok:
    sys.exit("토큰이 올바르지 않습니다. BotFather 토큰을 다시 복사해 주세요.")
name = r.json()["result"]["username"]
print("봇 확인: @%s" % name)
input("텔레그램에서 @%s 대화창을 열고 '시작'(또는 아무 글자)을 보낸 뒤 Enter를 누르세요: " % name)
u = requests.get("https://api.telegram.org/bot%s/getUpdates" % tok, timeout=10).json().get("result", [])
cid = None
for it in reversed(u):
    m = it.get("message") or it.get("channel_post") or {}
    if m.get("chat", {}).get("type") == "private":
        cid = m["chat"]["id"]; break
if not cid:
    sys.exit("받은 메시지가 없습니다. 봇 대화창에서 메시지를 보낸 뒤 다시 실행해 주세요.")
set_env("TG_BOT_TOKEN", tok)
set_env("TG_CHAT_ID", str(cid))
requests.post("https://api.telegram.org/bot%s/sendMessage" % tok,
              data={"chat_id": cid, "text": "✅ 모의투자 알림 연결 완료\n주문 접수·체결·실패·청산 때 이 대화로 알려 드립니다."}, timeout=10)
print("완료! 텔레그램에 연결 완료 메시지가 갔는지 확인하세요.")
