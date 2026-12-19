"""edge-tts(무료) 로 장면별 음성 생성. mp3 → wav 변환은 ffmpeg."""
import os, asyncio, subprocess, json

VOICES = [("ko-KR-SunHiNeural", "선희 · 여성 · 또렷한"), ("ko-KR-InJoonNeural", "인준 · 남성 · 차분한"), ("ko-KR-HyunsuMultilingualNeural", "현수 · 남성 · 자연스러운")]


def _rate(speed):
    p = int(round((float(speed) - 1.0) * 100))
    return ("+%d%%" if p >= 0 else "%d%%") % p


async def _go(text, voice, rate, out):
    import edge_tts
    await edge_tts.Communicate(text, voice, rate=rate).save(out)


def synth(text, out_mp3, voice=None, speed=1.0):
    voice = voice or VOICES[0][0]
    if voice not in [v[0] for v in VOICES]:
        raise RuntimeError("지원하지 않는 음성입니다")
    last = None
    for _ in range(3):
        try:
            asyncio.run(_go(text, voice, _rate(speed), out_mp3))
            if os.path.getsize(out_mp3) > 500: return duration(out_mp3)
        except Exception as e:
            last = e
    raise RuntimeError("음성 생성 실패: %s" % str(last)[:150])


def duration(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", path], capture_output=True, text=True)
    try: return float(json.loads(r.stdout)["format"]["duration"])
    except Exception: raise RuntimeError("오디오 길이를 읽지 못했습니다")


def to_wav(mp3, wav, whole_dur=None):
    af = ["-af", "apad=whole_dur=%.3f" % whole_dur] if whole_dur else []
    r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", mp3] + af + ["-ar", "44100", "-ac", "1", wav], capture_output=True, text=True)
    if r.returncode: raise RuntimeError("wav 변환 실패: " + r.stderr[-150:])
