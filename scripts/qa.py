"""Plays all eight games by touch inside the arcade and checks the parts the arcade is responsible for.

  <playwright python> scripts/qa.py [--base http://127.0.0.1:4600] [--only squad,maze] [--size big|small]
Per game: first-time start screen -> game runs -> pause really freezes the picture -> resume moves again ->
help sheet -> leave by button -> record / save kept -> open again (no start screen) -> leave by phone back button.
Outside servers are blocked, so the village game never writes to its online ranking.
Pictures: .qa_tmp/qa/<size>/<game>-*.png
"""
import argparse, hashlib, io, os, sys, threading, time
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--base", default="http://127.0.0.1:4600")
ap.add_argument("--only", default="")
ap.add_argument("--size", default="big", choices=["big", "small"])
a = ap.parse_args()
OUT = f".qa_tmp/qa/{a.size}"
os.makedirs(OUT, exist_ok=True)
HOST = a.base.split("//")[1].split(":")[0].split("/")[0]
SIZES = {"big": ((412, 780), (860, 384)), "small": ((360, 612), (732, 326))}[a.size]
fails, notes, lock = [], [], threading.Lock()


def say(kind, text):
    with lock:
        (fails if kind == "FAIL" else notes).append(text)
        print(kind, text, flush=True)


class Run:
    def __init__(self, g, pg):
        self.g, self.pg = g, pg

    @property
    def f(self):
        return next(x for x in self.pg.frames if x.parent_frame)

    def tap(self, sel, wait=500):
        el = self.f.locator(sel).first
        el.scroll_into_view_if_needed(timeout=4000)
        el.tap(timeout=5000)
        self.pg.wait_for_timeout(wait)

    def text(self, t, wait=500):
        self.f.get_by_text(t).first.tap(timeout=5000)
        self.pg.wait_for_timeout(wait)

    def shot(self, n):
        self.pg.screenshot(path=f"{OUT}/{self.g}-{n}.png")

    def frame_hash(self):
        # The picture under the sheet: only the game area above/beside the dialog.
        w, h = self.pg.viewport_size["width"], self.pg.viewport_size["height"]
        clip = {"x": 60, "y": 60, "width": w - 70, "height": h * 0.2}
        return hashlib.md5(self.pg.screenshot(clip=clip)).hexdigest()

    def frames(self, ms):
        return self.f.evaluate("ms=>new Promise(r=>{let n=0,on=true;const t=()=>{n++;if(on)requestAnimationFrame(t)};requestAnimationFrame(t);setTimeout(()=>{on=false;r(n)},ms)})", ms)


def squad(r):
    r.text("출동!", 1200)
    r.pg.touchscreen.tap(200, 500); r.pg.wait_for_timeout(1500)


def maze(r):
    r.f.evaluate("()=>localStorage.setItem('maze.best.20x14','31.42')")


def wave(r):
    r.tap("#start", 2500)


def mecha86(r):
    r.tap("#btn-start-play", 2500)


def village(r):
    r.f.locator(".nickname-input").fill("시험"); r.text("확정", 900)
    r.tap("[data-class-choice=warrior]", 200); r.tap("[data-title-new]", 6000)


def city(r):
    r.tap("#start-btn", 2500)


def blaster(r):
    r.f.get_by_text("완전 랜덤 총 만들기").first.scroll_into_view_if_needed(); r.text("완전 랜덤 총 만들기", 900)


def mafia(r):
    r.text("솔로 게임 시작", 1200)


# game: (needs sideways, steps, key that must exist after leaving, does the picture move by itself)
GAMES = {
    "squad": (0, squad, None, True), "maze": (0, maze, "maze.best.20x14", False), "wave": (1, wave, None, True),
    "mecha86": (1, mecha86, None, True), "village": (1, village, "ai-game-lab", True), "city": (1, city, None, True),
    "blaster": (0, blaster, "blaster_lab_save_p1", True), "mafia": (0, mafia, None, False),
}


def play(g, b):
    land, steps, key, moves = GAMES[g]
    w, h = SIZES[1 if land else 0]
    c = b.new_context(viewport={"width": w, "height": h}, screen={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ko-KR")
    pg = c.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.on("dialog", lambda d: d.accept())
    ok = lambda cond, what: None if cond else say("FAIL", f"{g}: {what}")
    pg.goto(f"{a.base}/seo-arcade/"); pg.wait_for_selector("[data-play]")
    r = Run(g, pg)
    pg.locator(f"#shelves [data-play={g}]").tap()
    btn = pg.get_by_text("알겠어요, 시작!")
    btn.wait_for(timeout=4000)
    box = btn.bounding_box()
    ok(box["y"] + box["height"] <= h, "start button is below the screen")
    btn.tap()
    pg.wait_for_function("document.querySelector('#loader').hidden", timeout=30000)
    pg.wait_for_timeout(500); r.shot("1open")
    steps(r); r.shot("2play")
    fb = pg.locator("#screen iframe").bounding_box()
    ok(fb["x"] >= 0 and fb["x"] + fb["width"] <= w + 1 and fb["y"] + fb["height"] <= h + 1, f"game frame leaves the screen {fb}")
    before = r.frames(700)
    # pause
    pg.locator("#btn-leave").tap(); pg.wait_for_selector("#sheet[open]"); pg.wait_for_timeout(450)
    stop = r.frames(700); h1 = r.frame_hash(); pg.wait_for_timeout(700); h2 = r.frame_hash()
    ok(stop == 0, f"game kept running while paused ({stop} frames)")
    ok(h1 == h2 or not moves, "picture changed while paused")
    r.shot("3pause")
    pg.locator("#sheet [data-close]").tap(); pg.wait_for_timeout(400)
    after = r.frames(700)
    ok(after > 5, f"game did not resume ({after} frames)")
    # help
    pg.locator("#btn-how").tap(); pg.wait_for_selector("#sheet[open]"); pg.wait_for_timeout(300)
    sb = pg.locator("#sheet").bounding_box()
    ok(sb["y"] >= 0 and sb["y"] + sb["height"] <= h + 1, "help sheet does not fit")
    pg.locator("#sheet [data-close]").tap(); pg.wait_for_timeout(300)
    # leave with the button
    pg.locator("#btn-leave").tap(); pg.locator("#sheet [data-x=leave]").tap()
    pg.wait_for_selector("#lobby:not([hidden])", timeout=3000); pg.wait_for_timeout(300)
    ok(pg.locator("iframe").count() == 0, "game still loaded after leaving")
    ok(pg.locator("#again [data-play]").get_attribute("data-play") == g, "'또 하기' does not show this game")
    if key:
        ok(pg.evaluate("k=>Object.keys(localStorage).some(x=>x.startsWith(k))", key), f"no saved data ({key})")
    r.shot("4lobby")
    # second time: straight in, then the phone's back button
    pg.locator("#again [data-play]").tap(); pg.wait_for_timeout(300)
    ok(pg.get_by_text("알겠어요, 시작!").count() == 0, "start screen shown again")
    pg.wait_for_function("document.querySelector('#loader').hidden", timeout=30000)
    if g in ("village", "squad", "wave"):
        if g == "village":
            say("note", f"village second visit: {r.f.evaluate('()=>document.body.innerText.slice(0,160).replace(/\\s+/g, String.fromCharCode(32))')}")
            pg.wait_for_timeout(500)
        else:
            steps(r)
    pg.evaluate("history.back()"); pg.wait_for_selector("#sheet[open]", timeout=3000)
    pg.locator("#sheet [data-x=leave]").tap()
    pg.wait_for_selector("#lobby:not([hidden])", timeout=3000)
    ok(not errs, f"page errors {errs[:3]}")
    say("done", f"{g}: frames play {before} / pause {stop} / resume {after}")
    c.close()


def worker(ids):
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", f"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE {HOST}"])
        for g in ids:
            try:
                play(g, b)
            except Exception as e:
                say("FAIL", f"{g}: {str(e)[:260]}")
        b.close()


want = [x for x in a.only.split(",") if x] or list(GAMES)
t0 = time.time()
ts = [threading.Thread(target=worker, args=(want[i::4],)) for i in range(4) if want[i::4]]
[t.start() for t in ts]; [t.join() for t in ts]
print(f"{len(want)} games, {len(fails)} failures, {time.time() - t0:.0f}s")
sys.exit(1 if fails else 0)
