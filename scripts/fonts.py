"""Cuts Pretendard (OFL) down to the letters this app shows, under its own name.

  python scripts/fonts.py            (needs fonttools + brotli and Pretendard installed on this PC)
Run again whenever on-screen text changes; test/shell.test.mjs fails if a letter is missing.
"""
import glob, os, re
from fontTools import subset
from fontTools.ttLib import TTFont

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
text = "".join(open(f, encoding="utf-8").read() for f in glob.glob(root + "/public/*.html") + [root + "/public/app.js", root + "/public/games.js"])
chars = set(re.findall(r"[가-힣ㄱ-ㅎㅏ-ㅣ「」·…]", text)) | {chr(c) for c in range(32, 127)}
# Names and numbers can hold any syllable; those fall back to the phone's own font.
folders = [os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\Windows\Fonts"), r"C:\Windows\Fonts"]
for weight, name in ((800, "ExtraBold"), (500, "Medium")):
    src = next(p for d in folders for p in [os.path.join(d, f"Pretendard-{name}.ttf")] if os.path.exists(p))
    o = subset.Options(flavor="woff2", layout_features=["kern", "tnum"], name_IDs=["*"], hinting=False)
    f = subset.load_font(src, o)
    s = subset.Subsetter(o)
    s.populate(unicodes=[ord(c) for c in chars])
    s.subset(f)
    keep = {0: None, 13: None, 14: None}
    f["name"].names = [r for r in f["name"].names if r.nameID in keep]
    for i, v in {1: "SEO Arcade", 2: "Regular", 3: f"SEO Arcade {weight}", 4: f"SEO Arcade {weight}", 6: f"SEOArcade-{weight}", 16: "SEO Arcade", 17: str(weight)}.items():
        f["name"].setName(v, i, 3, 1, 0x409)
    out = f"{root}/public/fonts/arcade-{weight}.woff2"
    subset.save_font(f, out, o)
    print(out, os.path.getsize(out), "bytes", len(chars), "letters")
open(root + "/public/fonts/letters.txt", "w", encoding="utf-8", newline="\n").write("".join(sorted(c for c in chars if "가" <= c <= "힣")) + "\n")
