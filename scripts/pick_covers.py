"""Cuts the chosen cover pictures to 4:3 and saves public/covers/<id>.webp (640x480).

  python scripts/pick_covers.py squad=6 maze=2 ...      (number = candidate from covers.py)
"""
import os, sys
from PIL import Image

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# centre x, centre y, width of the cut, all as a share of the picture
CUT = {
    "squad": (0.5, 0.64, 0.5), "maze": (0.27, 0.27, 0.5), "wave": (0.5, 0.52, 0.62), "mecha86": (0.42, 0.5, 0.53),
    "village": (0.48, 0.5, 0.8), "city": (0.56, 0.56, 0.72), "blaster": (0.31, 0.53, 0.62), "mafia": (0.785, 0.5, 0.43),
}
for arg in sys.argv[1:]:
    g, n = arg.split("=")
    im = Image.open(f"{root}/.qa_tmp/covers/{g}-{n}.png").convert("RGB")
    cx, cy, w = CUT[g]
    w *= im.width; h = w * 3 / 4
    x = min(max(cx * im.width - w / 2, 0), im.width - w); y = min(max(cy * im.height - h / 2, 0), im.height - h)
    out = f"{root}/public/covers/{g}.webp"
    im.crop((round(x), round(y), round(x + w), round(y + h))).resize((640, 480), Image.LANCZOS).save(out, quality=80, method=6)
    print(g, os.path.getsize(out) // 1024, "KB")
