"""Takes the lobby cover pictures from the real games (scores, buttons and menus hidden).

  <playwright python> scripts/covers.py [--only squad,maze] [--base http://127.0.0.1:4600] [--out .qa_tmp/covers]
Writes several candidates per game as PNG. Pick with:  python scripts/pick_covers.py squad=2 maze=1 ...
Outside servers are blocked, so nothing is written to the village game's online ranking.
"""
import argparse, os, sys, threading
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--only", default="")
ap.add_argument("--base", default="https://seohyunbum.github.io")
ap.add_argument("--out", default=".qa_tmp/covers")
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)
HOST = a.base.split("//")[1].split(":")[0].split("/")[0]


def hide(pg, css):
    pg.add_style_tag(content=css)


def squad(pg, snap):
    pg.get_by_text("출동!").first.click()
    hide(pg, "#hud{visibility:hidden!important}")
    pg.wait_for_timeout(1500)
    pg.mouse.move(480, 600); pg.mouse.down()
    for i in range(6):
        pg.mouse.move(480 + (90 if i % 2 else -10), 600, steps=4)
        pg.wait_for_timeout(1500)
        snap()


def maze(pg, snap):
    hide(pg, "#install,header,.bar{display:none!important}")
    pg.evaluate("()=>{const s=document.querySelector('#lv');s.value=s.options[0].value;s.dispatchEvent(new Event('change',{bubbles:true}))}")
    pg.wait_for_timeout(800); snap()
    pg.get_by_text("정답 보기").first.evaluate("e=>e.click()")
    pg.wait_for_timeout(400); snap()


def wave(pg, snap):
    hide(pg, "#hud,#worldTag,#rotHint,#howto,#tip,#toast{display:none!important}")
    pg.evaluate("""()=>{const b=baseNode();const mk=(k,t,x,y,e={})=>Object.assign({kind:k==='turret'?undefined:k,tier:t,x,y,cd:0,shootFlash:0,aim:0,aimT:null,coilT:0,spin:0,ang:0,hitT:0,dealt:0},e);
      G.turrets.push(mk('turret',8,b.x-170,b.y-110),mk('rapid',7,b.x+175,b.y-110),mk('laser',4,b.x-190,b.y+110,{ang:-.78}),mk('launcher',4,b.x+180,b.y+115,{coilT:80}),mk('turret',5,b.x-20,b.y-210));}""")
    pg.locator("#start").evaluate("e=>e.click()")
    for _ in range(5):
        pg.wait_for_timeout(1700); snap()


def mecha86(pg, snap):
    hide(pg, "#controls,#intro,#titlecard,#caption,.letterbox{display:none!important}")
    pg.evaluate("()=>document.querySelector('#btn-start').click()")
    pg.wait_for_timeout(500)
    for i in (5, 8, 8):
        pg.evaluate("i=>document.querySelectorAll('#chips button')[i].click()", i)
        pg.wait_for_timeout(2200); snap()


def village(pg, snap):
    pg.locator(".nickname-input").fill("표지"); pg.get_by_text("확정").first.click(); pg.wait_for_timeout(700)
    pg.wait_for_timeout(1200)
    st = pg.add_style_tag(content=".title-screen,.game-ui>*:not(canvas){visibility:hidden!important}")
    snap()
    pg.evaluate("()=>{document.querySelector('[data-class-choice=warrior]').click();document.querySelector('[data-title-new]').click()}")
    pg.wait_for_timeout(9000); snap()
    for _ in range(3):
        pg.mouse.move(480, 360); pg.mouse.down(); pg.mouse.move(700, 360, steps=8); pg.mouse.up(); pg.wait_for_timeout(700); snap()


def city(pg, snap):
    pg.locator("#start-btn").click()
    hide(pg, "#hud,#touch,.screen,#toast{visibility:hidden!important}")
    pg.wait_for_timeout(2200); snap()
    for _ in range(4):
        pg.mouse.move(480, 360); pg.mouse.move(760, 350, steps=8); pg.wait_for_timeout(900); snap()


def blaster(pg, snap):
    pg.wait_for_timeout(600)
    for _ in range(8):
        pg.get_by_text("완전 랜덤 총 만들기").first.evaluate("e=>e.click()")
        pg.wait_for_timeout(900); snap()


def mafia(pg, snap):
    pg.wait_for_timeout(500); snap()
    pg.mouse.wheel(0, 420); pg.wait_for_timeout(700); snap()


GAMES = {"squad": ("last_squard", squad), "maze": ("Maze", maze), "wave": ("wave-arena", wave), "mecha86": ("brick-86", mecha86), "village": ("YUNU_GAME", village), "city": ("brick-city-defense", city), "blaster": ("blaster", blaster), "mafia": ("mafia-game", mafia)}
want = [w for w in a.only.split(",") if w] or list(GAMES)


def run(ids):
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", f"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE {HOST}"])
        for g in ids:
            repo, fn = GAMES[g]
            pg = b.new_context(viewport={"width": 960, "height": 720}, device_scale_factor=2, locale="ko-KR").new_page()
            pg.on("dialog", lambda d: d.accept())
            n = [0]

            def snap():
                n[0] += 1
                pg.screenshot(path=f"{a.out}/{g}-{n[0]}.png")

            try:
                pg.goto(f"{a.base}/{repo}/?seoIdent=off", wait_until="load")
                pg.wait_for_timeout(1500)
                fn(pg, snap)
                print(g, n[0], "pictures")
            except Exception as e:
                print(g, "FAIL", str(e).split("\n")[0][:200])
        b.close()


ts = [threading.Thread(target=run, args=(want[i::3],)) for i in range(3)]
[t.start() for t in ts]; [t.join() for t in ts]
