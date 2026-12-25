"""Draws the app icon (one SVG here) into every PNG size + the picture shown when the link is shared.

  <playwright python> scripts/icons.py
"""
import os
from playwright.sync_api import sync_playwright

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = root + "/public/icons"
# A joystick whose ball wears the intro's orbit ring.
ART = """<g fill="none" stroke-linecap="round">
<rect x="116" y="356" width="280" height="76" rx="26" fill="#fff6e3"/>
<rect x="116" y="404" width="280" height="28" rx="14" fill="#cfc3ea"/>
<circle cx="336" cy="380" r="17" fill="#ff5a4d"/>
<path d="M226 372V214" stroke="#cfc3ea" stroke-width="30"/>
<ellipse cx="226" cy="168" rx="142" ry="42" transform="rotate(-24 226 168)" stroke="#fff" stroke-width="9" opacity=".9"/>
<circle cx="226" cy="168" r="78" fill="#ffcb45"/>
<path d="M176 146a56 56 0 0 1 40-32" stroke="#fff6e3" stroke-width="15"/>
<path d="M104 238A142 42 -24 0 0 356 104" stroke="#fff" stroke-width="9" transform="rotate(0)"/>
</g>"""


def svg(size, radius, scale):
    m = 256 - 256 * scale
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 512 512"><rect width="512" height="512" rx="{radius}" fill="#2a2157"/><g transform="translate({m} {m}) scale({scale})">{ART}</g></svg>'


OG = f"""<body style="margin:0;width:1200px;height:630px;background:#1a1533;display:flex;align-items:center;gap:44px;padding:0 60px;box-sizing:border-box;font-family:Pretendard;color:#fff6e3">
<div style="flex:none">{svg(300, 70, 1)}</div><div><div style="font-weight:800;font-size:96px;line-height:1.1">SEO <span style="color:#ffcb45">오락실</span></div>
<div style="font-weight:500;font-size:36px;margin-top:14px;color:#c3b9df">아이와 아빠가 만든 게임 여덟 개</div>
<div style="display:grid;grid-template-columns:repeat(4,150px);gap:12px;margin-top:30px">%s</div></div></body>"""

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page()
    for name, size, radius, scale in (("icon-192", 192, 112, 1), ("icon-512", 512, 112, 1), ("icon-180", 180, 0, 0.92), ("icon-maskable-512", 512, 0, 0.78)):
        pg.set_viewport_size({"width": size, "height": size})
        pg.set_content(f'<style>body{{margin:0;background:transparent}}svg{{display:block}}</style>{svg(size, radius, scale)}')
        pg.screenshot(path=f"{out}/{name}.png", omit_background=True)
    import base64
    pics = "".join(f'<img style="width:150px;height:112px;border-radius:10px;object-fit:cover" src="data:image/webp;base64,{base64.b64encode(open(f"{root}/public/covers/{g}.webp","rb").read()).decode()}">' for g in ("squad", "maze", "wave", "mecha86", "village", "city", "blaster", "mafia"))
    pg.set_viewport_size({"width": 1200, "height": 630})
    pg.set_content(OG % pics)
    pg.wait_for_timeout(300)
    pg.screenshot(path=f"{out}/og.png")
    b.close()
