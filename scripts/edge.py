"""Unusual situations: intro for real visitors, no internet, wrong way up, back button, reload, install help.

  node scripts/build.mjs && ARCADE_DIST=1 node scripts/dev.mjs 4605      (offline check needs the built copy)
  <playwright python> scripts/edge.py [--base http://127.0.0.1:4605]
"""
import argparse, os, sys, threading, time
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--base", default="http://127.0.0.1:4605")
ap.add_argument("--only", default="")
a = ap.parse_args()
URL = f"{a.base}/seo-arcade/"
HOST = a.base.split("//")[1].split(":")[0].split("/")[0]
OUT = ".qa_tmp/edge"
os.makedirs(OUT, exist_ok=True)
bad = []
REAL = "Object.defineProperty(navigator,'webdriver',{get:()=>false})"
KAKAO = "Mozilla/5.0 (Linux; Android 14; SM-S921N; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0 Mobile Safari/537.36 KAKAOTALK/10.9.0"
IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"


def ok(cond, what):
    print("ok  " if cond else "FAIL", what, flush=True)
    if not cond:
        bad.append(what)


def page(b, w=390, h=760, **k):
    c = b.new_context(viewport={"width": w, "height": h}, screen={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="ko-KR", **k)
    return c, c.new_page()


def begin(pg, g):
    pg.locator(f"#shelves [data-play={g}]").tap()
    pg.get_by_text("알겠어요, 시작!").tap()
    pg.wait_for_function("document.querySelector('#loader').hidden", timeout=30000)


def inner(pg):
    return next(f for f in pg.frames if f.parent_frame)


def intro(b):
    c, pg = page(b)
    pg.add_init_script(REAL)
    pg.goto(URL)
    ok(pg.locator("#seo-studio-ident").count() == 1, "intro plays when the app opens")
    pg.wait_for_timeout(2600); pg.screenshot(path=f"{OUT}/intro.png")
    pg.wait_for_function("!document.querySelector('#seo-studio-ident')", timeout=5000)
    ok(pg.locator(".sign.sign-on").count() == 1, "sign lights up after the intro")
    for g in ("maze", "squad", "wave", "blaster"):
        pg.locator(f"#shelves [data-play={g}]").tap(); pg.wait_for_selector("#screen iframe"); pg.wait_for_timeout(1500)
        ok(inner(pg).locator("#seo-studio-ident").count() == 0, f"no second intro inside {g}")
        pg.locator("#btn-leave").tap(); pg.wait_for_selector("#lobby:not([hidden])")
    pg.reload(); pg.wait_for_selector("#seo-studio-ident")
    pg.touchscreen.tap(200, 300); pg.wait_for_timeout(900)
    ok(pg.locator("#seo-studio-ident").count() == 0, "a tap skips the intro")
    c.close()


def broken(b):
    c, pg = page(b)
    pg.goto(URL)
    pg.route("**/Maze/**", lambda r: r.abort())
    pg.locator("#shelves [data-play=maze]").tap()
    pg.get_by_text("다시 켜기").wait_for(timeout=6000); pg.screenshot(path=f"{OUT}/fail.png")
    ok(True, "a game that cannot load says so")
    pg.unroute("**/Maze/**"); pg.get_by_text("다시 켜기").tap()
    pg.get_by_text("알겠어요, 시작!").tap(); pg.wait_for_function("document.querySelector('#loader').hidden", timeout=20000)
    ok(inner(pg).locator("canvas").count() > 0, "'다시 켜기' then works")
    pg.locator("#btn-leave").tap(); pg.locator("#sheet [data-x=leave]").tap(); pg.wait_for_selector("#lobby:not([hidden])")
    pg.route("**/last_squard/**", lambda r: r.fulfill(status=404, content_type="text/html", body="<h1>404</h1>"))
    pg.locator("#shelves [data-play=squad]").tap()
    pg.get_by_text("게임을 불러오지 못했어요").wait_for(timeout=6000)
    ok(True, "a missing game page is not shown as a game")
    pg.locator("#btn-leave").tap(); pg.wait_for_timeout(600)
    pg.route("**/blaster/**/*.js", lambda r: r.abort())
    pg.locator("#shelves [data-play=blaster]").tap()
    pg.get_by_text("게임을 불러오지 못했어요").wait_for(timeout=6000)
    ok(True, "a game whose scripts are lost halfway says so")
    pg.locator("#btn-leave").tap(); pg.wait_for_timeout(600)
    ok(pg.locator("#lobby").is_visible(), "leaving from the failure screen works")
    c.close()


def offline(b):
    c, pg = page(b)
    pg.goto(URL)
    pg.evaluate("navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready)")
    pg.wait_for_function("navigator.serviceWorker.controller", timeout=8000); pg.wait_for_timeout(500)
    c.set_offline(True); pg.reload(); pg.wait_for_selector("[data-play]", timeout=8000); pg.wait_for_timeout(600)
    shown = pg.evaluate("[...document.images].filter(i=>i.complete&&i.naturalWidth).length")
    pg.screenshot(path=f"{OUT}/offline.png")
    ok(shown >= 4, f"lobby opens without internet ({shown} covers)")
    ok(pg.evaluate("document.fonts.check('800 16px \"SEO Arcade\"')"), "font works without internet")
    pg.locator("#shelves [data-play=city]").tap(); pg.get_by_text("인터넷이 끊겼어요").wait_for(timeout=8000)
    ok(True, "a game that needs internet says so")
    c.close()


def turning(b):
    c, pg = page(b)  # like an iPhone: no full screen, no rotation lock
    pg.add_init_script("Element.prototype.requestFullscreen=undefined")
    pg.goto(URL); begin(pg, "wave")
    ok(pg.locator("#turn").is_visible(), "sideways game held upright asks to turn")
    count = "ms=>new Promise(r=>{let n=0,on=true;const t=()=>{n++;if(on)requestAnimationFrame(t)};requestAnimationFrame(t);setTimeout(()=>{on=false;r(n)},ms)})"
    ok(inner(pg).evaluate(count, 500) == 0, "game waits while asking")
    pg.screenshot(path=f"{OUT}/turn.png")
    pg.set_viewport_size({"width": 760, "height": 390})
    pg.wait_for_timeout(700); pg.screenshot(path=f"{OUT}/turned.png")
    side = pg.locator("#turn").is_hidden() and pg.locator("#stage.side").count() == 1
    ok(side and inner(pg).evaluate(count, 500) > 5, "turning the phone starts it")
    c.close()


def back(b):
    c, pg = page(b, 820, 380)
    pg.goto(URL); begin(pg, "village")
    f = inner(pg)
    pg.on("dialog", lambda d: d.accept())
    f.locator(".nickname-input").fill("시험"); f.get_by_text("확정").first.tap(); pg.wait_for_timeout(700)
    f.locator("[data-class-choice=warrior]").first.evaluate("e=>e.click()"); f.locator("[data-title-new]").first.evaluate("e=>e.click()"); pg.wait_for_timeout(6000)
    before = pg.evaluate("Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage[k].length]))")
    for i in range(3):
        pg.evaluate("history.back()"); pg.wait_for_selector("#sheet[open]", timeout=3000)
        if i < 2:
            pg.locator("#sheet [data-close]").tap(); pg.wait_for_timeout(300)
    ok(True, "back button asks every time inside the village")
    pg.locator("#sheet [data-x=leave]").tap(); pg.wait_for_selector("#lobby:not([hidden])", timeout=3000)
    after = pg.evaluate("Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage[k].length]))")
    grew = sorted(k for k in after if after[k] != before.get(k))
    idb = pg.evaluate("indexedDB.databases().then(d=>d.map(x=>x.name))")
    print("     village storage changed on leave:", grew, "| databases:", idb, "| keys:", sorted(after))
    ok(any("save" in k.lower() for k in after), "village saved on leaving")
    ok(pg.url.split("#")[0] == URL, "address is still the arcade")
    c.close()


def reload(b):
    c, pg = page(b)
    pg.goto(URL); begin(pg, "squad"); pg.reload(); pg.wait_for_selector("[data-play]")
    ok(pg.locator("#lobby").is_visible() and pg.locator("#again [data-play=squad]").count() == 1, "reload returns to the lobby with the last game on top")
    pg.locator("#btn-share").tap(); pg.wait_for_timeout(500); pg.screenshot(path=f"{OUT}/share.png")
    ok(pg.locator("#toast.on").count() + pg.locator("#sheet[open]").count() > 0, "share without a share menu gives the address")
    c.close()


def install(b):
    for name, ua, want in (("kakao", KAKAO, "크롬이나 삼성 인터넷"), ("iphone", IPHONE, "사파리 아래쪽"), ("android", None, "삼성 인터넷: 아래")):
        c, pg = page(b, **({"user_agent": ua} if ua else {}))
        pg.goto(URL); pg.locator("#btn-install").tap(); pg.wait_for_timeout(350)
        ok(want in pg.locator("#sheet").inner_text(), f"install help for {name}")
        pg.screenshot(path=f"{OUT}/install-{name}.png")
        c.close()


def worker(jobs):
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist", f"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE {HOST}"])
        for j in jobs:
            try:
                j(b)
            except Exception as e:
                ok(False, f"{j.__name__}: {str(e)[:240]}")
        b.close()


t0 = time.time()
want = [x for x in a.only.split(",") if x]
pick = lambda js: [j for j in js if not want or j.__name__ in want]
ts = [threading.Thread(target=worker, args=(pick(j),)) for j in ([intro], [broken, turning], [back, install], [offline, reload])]
[t.start() for t in ts]; [t.join() for t in ts]
print(f"{len(bad)} failures, {time.time() - t0:.0f}s")
sys.exit(1 if bad else 0)
