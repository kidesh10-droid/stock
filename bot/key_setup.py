"""AI·유튜브 키를 ~/bot/.env 에 넣습니다. 입력은 화면에 보이지 않고, 채팅/GitHub 에는 어디에도 남지 않습니다.
사용: python key_setup.py   (넣을 키만 입력하고 나머지는 그냥 Enter)"""
import os, re, getpass, stat

ENV = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
ITEMS = [("GEMINI_API_KEY", "Gemini API 키 (aistudio.google.com 에서 발급)"), ("OPENAI_API_KEY", "OpenAI(GPT) API 키 (platform.openai.com)"),
         ("ANTHROPIC_API_KEY", "Anthropic(Claude) API 키 (console.anthropic.com)"), ("YOUTUBE_API_KEY", "YouTube Data API 키 (console.cloud.google.com)"), ("DASH_PASS", "대시보드 로그인 비밀번호 (인터넷에 열리므로 12자 이상, 길고 어렵게)")]


def main():
    lines = open(ENV, encoding="utf-8").read().splitlines() if os.path.exists(ENV) else []
    have = {re.match(r"([A-Z_]+)=", l).group(1) for l in lines if re.match(r"([A-Z_]+)=", l)}
    changed = []
    for k, label in ITEMS:
        v = getpass.getpass("%s%s\n  붙여 넣고 Enter (건너뛰려면 그냥 Enter, 화면에 안 보입니다): " % (label, " [이미 있음]" if k in have else "")).strip()
        if not v: continue
        if k == "DASH_PASS":
            if len(v) < 12 or " " in v or v.isalpha() or v.isdigit():
                print("  → 12자 이상, 공백 없이, 글자와 숫자를 섞어 주세요. 건너뜁니다."); continue
        elif not re.fullmatch(r"[A-Za-z0-9_\-\.]{20,}", v):
            print("  → 형식이 이상해서 건너뜁니다. 다시 복사해 주세요."); continue
        lines = [l for l in lines if not l.startswith(k + "=")] + ["%s=%s" % (k, v)]; changed.append(k)
    open(ENV, "w", encoding="utf-8").write("\n".join(lines) + "\n")
    os.chmod(ENV, stat.S_IRUSR | stat.S_IWUSR)
    print("저장됨:", ", ".join(changed) if changed else "(변경 없음)")
    print("적용하려면: systemctl restart kis-dash")


if __name__ == "__main__":
    main()
