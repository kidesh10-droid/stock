"""장면별 음성 + 자막 프레임 → mp4 초안, SRT, 캡컷용 ZIP. (Pillow + ffmpeg)"""
import os, re, glob, shutil, zipfile, subprocess, textwrap
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from . import store, tts, script as scr

FONTS = [os.environ.get("FONT_PATH") or "", "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", "/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc",
         "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc", "/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf", "/usr/share/fonts/truetype/nanum/NanumGothic.ttf"]
THEMES = {"navy": ((16, 24, 48), (40, 70, 130)), "wine": ((48, 14, 24), (120, 36, 60)), "forest": ((12, 40, 30), (30, 100, 70)), "sun": ((60, 36, 10), (170, 100, 30)),
          "violet": ((30, 16, 56), (90, 50, 150)), "slate": ((20, 24, 30), (60, 70, 86))}
THEME_ORDER = list(THEMES)
SIZES = {"short": (1080, 1920), "long": (1920, 1080)}


def font_path():
    for f in FONTS:
        if f and os.path.isfile(f): return f
    return None


def check():
    return {"ffmpeg": bool(shutil.which("ffmpeg")), "font": bool(font_path()), "edge_tts": _has("edge_tts")}


def _has(m):
    try: __import__(m); return True
    except Exception: return False


def _font(size):
    fp = font_path()
    if not fp: raise RuntimeError("한글 폰트가 없습니다. 서버에서 apt install fonts-noto-cjk 를 실행해 주세요.")
    return ImageFont.truetype(fp, size)


def chunks(text, maxc):
    """문장 단위로 나누고, 길면 공백 기준으로 maxc 글자 안쪽으로 자릅니다."""
    parts = [s.strip() for s in re.split(r"(?<=[.?!…])\s+|\n+", text.strip()) if s.strip()]
    out = []
    for s in parts:
        while len(s) > maxc:
            cut = s.rfind(" ", 0, maxc)
            if cut < maxc // 2: cut = maxc
            out.append(s[:cut].strip()); s = s[cut:].strip()
        if s: out.append(s)
    return out or [text]


def _wrap(draw, text, font, width):
    """공백 단위로 줄바꿈하고, 한 단어가 너무 길 때만 글자 단위로 자릅니다."""
    lines, cur = [], ""
    for word in text.split(" "):
        trial = (cur + " " + word).strip()
        if draw.textlength(trial, font=font) <= width:
            cur = trial; continue
        if cur: lines.append(cur); cur = ""
        for ch in word:
            if draw.textlength(cur + ch, font=font) > width and cur: lines.append(cur); cur = ch
            else: cur += ch
    if cur: lines.append(cur)
    return lines


def gradient(size, c1, c2):
    w, h = size
    img = Image.new("RGB", (1, h))
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        px[0, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    return img.resize((w, h))


def background(size, theme, asset=None):
    if asset and os.path.isfile(asset):
        im = Image.open(asset).convert("RGB")
        w, h = size; r = max(w / im.width, h / im.height)
        im = im.resize((int(im.width * r) + 1, int(im.height * r) + 1))
        x, y = (im.width - w) // 2, (im.height - h) // 2
        im = im.crop((x, y, x + w, y + h))
        return Image.blend(im, Image.new("RGB", size, (0, 0, 0)), 0.45)
    c1, c2 = THEMES.get(theme, THEMES["navy"])
    return gradient(size, c1, c2)


def frame(size, theme, asset, section, on_screen, sub, idx=None):
    w, h = size
    im = background(size, theme, asset)
    d = ImageDraw.Draw(im)
    big = w >= 1500
    fs_sub = int(h * (0.037 if not big else 0.055)); fs_top = int(h * (0.021 if not big else 0.04)); fs_sec = int(h * (0.02 if not big else 0.03))
    pad = int(w * 0.08); mw = w - pad * 2
    if section:
        f = _font(max(18, fs_sec)); d.text((pad, int(h * 0.045)), section, font=f, fill=(255, 255, 255, 180))
    if on_screen:
        f = _font(fs_top * 2); lines = _wrap(d, on_screen, f, mw)
        y = int(h * 0.22) if not big else int(h * 0.16)
        for ln in lines[:3]:
            tw = d.textlength(ln, font=f); d.text(((w - tw) / 2, y), ln, font=f, fill=(255, 230, 120), stroke_width=4, stroke_fill=(0, 0, 0)); y += int(f.size * 1.25)
    f = _font(fs_sub); lines = _wrap(d, sub, f, mw)
    lh = int(f.size * 1.35); total = lh * len(lines)
    y = int(h * 0.64) if not big else int(h * 0.72)
    y = min(y, h - int(h * 0.06) - total)
    for ln in lines:
        tw = d.textlength(ln, font=f); d.text(((w - tw) / 2, y), ln, font=f, fill=(255, 255, 255), stroke_width=max(4, fs_sub // 11), stroke_fill=(0, 0, 0)); y += lh
    return im


def _run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode: raise RuntimeError("ffmpeg 오류: " + r.stderr[-300:])


def srt_time(t):
    ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return "%02d:%02d:%02d,%03d" % (h, m, s, ms)


def sections_of(script):
    return [(s["title"], sc) for s in script["sections"] for sc in s["scenes"]]


def timeline(p):
    """장면별 (시작, 길이, 자막 조각들) 계산. 음성이 없는 장면이 있으면 오류."""
    fmt = p["inputs"].get("format", "short"); maxc = 12 if fmt == "short" else 26
    t = 0.0; out = []
    for title, sc in sections_of(p["script"]):
        a = p["audio"].get(sc["id"])
        if not a or not os.path.isfile(store.path(p["id"], "audio", sc["id"] + ".mp3")): raise RuntimeError("음성이 없는 장면이 있습니다 (%s). 3단계에서 먼저 생성해 주세요." % sc["id"])
        dur = float(a["dur"]) + 0.25
        cs = chunks(sc["narration"], maxc); tot = sum(len(c) for c in cs) or 1
        parts = []; x = t
        for c in cs:
            dd = dur * len(c) / tot; parts.append((c, x, dd)); x += dd
        out.append({"scene": sc, "section": title, "start": t, "dur": dur, "parts": parts}); t += dur
    return out, t


def write_srt(p, tl):
    lines = []; n = 0
    for sc in tl:
        for c, st, dd in sc["parts"]:
            n += 1; lines += [str(n), "%s --> %s" % (srt_time(st), srt_time(st + dd)), c, ""]
    path = store.path(p["id"], "out", "subtitles.srt")
    open(path, "w", encoding="utf-8").write("\n".join(lines)); return path


def write_script_txt(p):
    s = p["script"]; L = [s.get("title", ""), ""]
    for sec in s["sections"]:
        L.append("■ " + sec["title"])
        for sc in sec["scenes"]:
            L += ["[%s] %s" % (sc["id"], sc["narration"]), "   화면: %s" % sc["visual"]]
            if sc.get("on_screen"): L.append("   문구: %s" % sc["on_screen"])
            if sc.get("source"): L.append("   근거: %s" % sc["source"])
        L.append("")
    if s.get("facts"):
        L.append("최신 확인 사항")
        L += ["- %s %s (%s)" % (f["text"], ("[" + f["date"] + "]") if f["date"] else "", f["source"]) for f in s["facts"]]
    path = store.path(p["id"], "out", "script.txt"); open(path, "w", encoding="utf-8").write("\n".join(L)); return path


ACCENTS = [(255, 230, 120), (130, 230, 255), (255, 170, 140), (170, 255, 170), (230, 180, 255), (255, 210, 90)]


def _seed(pid):
    return int(pid[:6], 16)


def overlay(size, section, on_screen, sub, accent, pos="low", hook=False):
    """배경 위에 얹는 투명 PNG: 가독성용 어두운 띠 + 섹션/강조문구/자막."""
    w, h = size
    im = Image.new("RGBA", size, (0, 0, 0, 0))
    big = w >= 1500
    fs_sub = int(h * (0.037 if not big else 0.055)); fs_top = int(h * (0.021 if not big else 0.04)); fs_sec = int(h * (0.02 if not big else 0.03))
    pad = int(w * 0.08); mw = w - pad * 2
    d = ImageDraw.Draw(im)
    f = _font(fs_sub); lines = _wrap(d, sub, f, mw)
    lh = int(f.size * 1.35); total = lh * len(lines)
    if pos == "mid": y = int(h * 0.5 - total / 2)
    else: y = min(int(h * 0.64) if not big else int(h * 0.72), h - int(h * 0.06) - total)
    # 자막 뒤 은은한 띠
    band = Image.new("RGBA", size, (0, 0, 0, 0)); bd = ImageDraw.Draw(band)
    bd.rectangle([0, max(0, y - int(lh * 0.5)), w, min(h, y + total + int(lh * 0.4))], fill=(0, 0, 0, 105))
    im = Image.alpha_composite(im, band.filter(ImageFilter.GaussianBlur(int(h * 0.012)))); d = ImageDraw.Draw(im)
    if section:
        d.text((pad, int(h * 0.045)), section, font=_font(max(18, fs_sec)), fill=(255, 255, 255, 200), stroke_width=2, stroke_fill=(0, 0, 0, 200))
    if on_screen:
        f2 = _font(int(fs_top * (2.5 if hook else 2))); ls = _wrap(d, on_screen, f2, mw)
        y2 = int(h * 0.2) if not big else int(h * 0.14)
        for ln in ls[:3]:
            tw = d.textlength(ln, font=f2); d.text(((w - tw) / 2, y2), ln, font=f2, fill=accent + (255,), stroke_width=5, stroke_fill=(0, 0, 0, 255)); y2 += int(f2.size * 1.25)
    for ln in lines:
        tw = d.textlength(ln, font=f); d.text(((w - tw) / 2, y), ln, font=f, fill=(255, 255, 255, 255), stroke_width=max(4, fs_sub // 11), stroke_fill=(0, 0, 0, 255)); y += lh
    return im


def _bg_filter(kind, size, frames, idx, dur):
    w, h = size
    base = "eq=brightness=-0.12:saturation=1.05,setsar=1,format=yuv420p"
    if kind == "video":
        return "[0:v]scale=%d:%d:force_original_aspect_ratio=increase,crop=%d:%d,fps=30,%s[bg]" % (w, h, w, h, base)
    ww, hh = int(w * 1.5), int(h * 1.5)
    zin = idx % 2 == 0
    z = "min(1.0+0.0007*on,1.3)" if zin else "max(1.3-0.0007*on,1.0)"
    pan = idx % 4
    x = {0: "iw/2-(iw/zoom/2)", 1: "(iw-iw/zoom)*on/%d" % frames, 2: "iw/2-(iw/zoom/2)", 3: "(iw-iw/zoom)*(1-on/%d)" % frames}[pan]
    return ("[0:v]scale=%d:%d:force_original_aspect_ratio=increase,crop=%d:%d,zoompan=z='%s':x='%s':y='ih/2-(ih/zoom/2)':d=%d:s=%dx%d:fps=30,%s[bg]"
            % (ww, hh, ww, hh, z, x, frames, w, h, base))


def _render_video(p, progress=lambda m: None):
    fmt = p["inputs"].get("format", "short")
    size = SIZES[fmt]
    tl, total = timeline(p)
    pid = p["id"]; work = store.path(pid, "out", "frames"); shutil.rmtree(work, ignore_errors=True); os.makedirs(work)
    seed = _seed(pid); accent = ACCENTS[seed % len(ACCENTS)]
    clips = []
    for i, sc in enumerate(tl):
        sid = sc["scene"]["id"]; dur = sc["dur"]; frames = int(dur * 30) + 2
        theme = p["bg"].get(sid, {}).get("theme") or THEME_ORDER[(i + seed) % len(THEME_ORDER)]
        media = None; kind = "image"
        for ext in ("mp4", "jpg", "png"):
            a = store.path(pid, "assets", sid + "." + ext)
            if os.path.isfile(a): media = a; kind = "video" if ext == "mp4" else "image"; break
        if media is None:
            media = os.path.join(work, sid + "_bg.jpg"); gradient(size, *THEMES.get(theme, THEMES["navy"])).save(media, quality=90)
        pos = "mid" if (i + seed) % 5 == 3 else "low"
        pngs = []
        for j, (c, st, dd) in enumerate(sc["parts"]):
            fp = os.path.join(work, "%s_t%02d.png" % (sid, j))
            overlay(size, sc["section"], sc["scene"].get("on_screen", ""), c, accent, pos, hook=(i == 0)).save(fp)
            pngs.append((fp, st - sc["start"], st - sc["start"] + dd))
        cmd = ["ffmpeg", "-y", "-loglevel", "error"]
        if kind == "video": cmd += ["-stream_loop", "-1"]
        cmd += ["-i", media]
        for fp, a, b in pngs: cmd += ["-loop", "1", "-framerate", "30", "-i", fp]
        fc = [_bg_filter(kind, size, frames, i + seed, dur)]; prev = "[bg]"
        for k, (fp, a, b) in enumerate(pngs):
            nxt = "[v%d]" % k
            fc.append("%s[%d:v]overlay=enable='between(t,%.3f,%.3f)':format=auto%s" % (prev, k + 1, a, b if k < len(pngs) - 1 else dur + 1, nxt)); prev = nxt
        out = os.path.join(work, "clip_%s.mp4" % sid)
        cmd += ["-filter_complex", ";".join(fc), "-map", prev, "-t", "%.3f" % dur, "-r", "30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-an", out]
        _run(cmd); clips.append(out)
        for fp, a, b in pngs: os.remove(fp)
        progress("화면 만드는 중 %d/%d" % (i + 1, len(tl)))
    lst = os.path.join(work, "list.txt")
    with open(lst, "w") as f:
        for c in clips: f.write("file '%s'\n" % c)
    alst = os.path.join(work, "audio.txt")
    with open(alst, "w") as f:
        for sc in tl:
            wav = os.path.join(work, sc["scene"]["id"] + "_pad.wav")   # 장면 길이에 딱 맞게 끝을 무음으로 채워 자막과 어긋나지 않게
            tts.to_wav(store.path(pid, "audio", sc["scene"]["id"] + ".mp3"), wav, whole_dur=sc["dur"])
            f.write("file '%s'\n" % wav)
    audio = os.path.join(work, "all.wav")
    _run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", alst, "-c", "copy", audio])
    out = store.path(pid, "out", "video.mp4")
    progress("영상 합치는 중")
    _run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst, "-i", audio, "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out])
    write_srt(p, tl); write_script_txt(p)
    shutil.rmtree(work, ignore_errors=True)
    return out, total


def render_video(p, progress=lambda m: None):
    """대시보드와 자동 제작(크론)이 동시에 ffmpeg 를 돌리지 않도록 파일 잠금으로 한 번에 하나만."""
    import fcntl
    os.makedirs(store.ROOT, exist_ok=True)
    with open(os.path.join(store.ROOT, ".render.lock"), "w") as lk:
        fcntl.flock(lk, fcntl.LOCK_EX)
        return _render_video(p, progress)


def make_zip(p):
    pid = p["id"]; tl, _ = timeline(p)
    write_srt(p, tl); write_script_txt(p)
    zp = store.path(pid, "out", "capcut_package.zip")
    with zipfile.ZipFile(zp, "w", zipfile.ZIP_DEFLATED) as z:
        for sc in tl:
            sid = sc["scene"]["id"]; wav = store.path(pid, "out", "wav", sid + ".wav")
            if not os.path.isfile(wav): os.makedirs(os.path.dirname(wav), exist_ok=True); tts.to_wav(store.path(pid, "audio", sid + ".mp3"), wav)
            z.write(wav, "audio/%s.wav" % sid)
        for ext in ("jpg", "png", "mp4"):
            for a in glob.glob(store.path(pid, "assets", "*." + ext)): z.write(a, "assets/" + os.path.basename(a))
        z.write(store.path(pid, "out", "subtitles.srt"), "subtitles.srt"); z.write(store.path(pid, "out", "script.txt"), "script.txt")
        v = store.path(pid, "out", "video.mp4")
        if os.path.isfile(v): z.write(v, "video_draft.mp4")
    return zp
