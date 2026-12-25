import { GAMES, GROUPS, byId, recordOf } from "./games.js";
import { openGame, goFull, leaveFull, isPortrait, touch } from "./stage.js";

const BUILD = "__BUILD__";
const MEMO = "seo-arcade:v1";
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/* ── what this phone remembers: last game, and which games' how-to was already read ── */
const memo = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(MEMO));
    if (v && typeof v === "object") return { last: v.last || null, seen: v.seen || {} };
  } catch {
    /* first visit or storage blocked */
  }
  return { last: null, seen: {} };
})();
function remember() {
  try {
    localStorage.setItem(MEMO, JSON.stringify(memo));
  } catch {
    /* private mode: works without memory */
  }
}
const safeStorage = () => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

/* ── lobby ── */
const holdIcon = (hold) =>
  `<svg class="hold" viewBox="0 0 18 18" aria-hidden="true">${hold === "land" ? '<rect x="1.5" y="4.5" width="15" height="9" rx="2"/>' : '<rect x="4.5" y="1.5" width="9" height="15" rx="2"/>'}</svg>`;
const holdWord = (g) => (g.hold === "land" ? "가로" : "세로");
const cover = (g, eager) => `<img src="./covers/${g.id}.webp" alt="" width="480" height="360" ${eager ? "" : 'loading="lazy"'} decoding="async">`;

function cabinet(g, ls, eager) {
  const rec = ls && recordOf(g, ls);
  return `<button type="button" class="cab" data-play="${g.id}" style="--c:${g.color};--i:${g.ink}">
    <span class="plate">${esc(g.title)}</span>
    <span class="shot">${cover(g, eager)}</span>
    <span class="panel"><span class="line">${esc(g.line)}</span>
      ${rec ? `<span class="rec">${esc(rec)}</span>` : ""}
      <span class="meta">${holdIcon(g.hold)}${holdWord(g)} · ${esc(g.time)}</span></span>
  </button>`;
}
function drawLobby() {
  const ls = safeStorage();
  const last = byId(memo.last);
  const rec = last && ls && recordOf(last, ls);
  $("#again").innerHTML = last
    ? `<button type="button" class="cab" data-play="${last.id}" style="--c:${last.color};--i:${last.ink}">
        <span class="shot">${cover(last, true)}</span>
        <span class="info"><span class="name">${esc(last.title)}</span>${rec ? `<span class="rec">${esc(rec)}</span>` : ""}
        <span class="coin go">또 하기</span></span></button>`
    : "";
  $("#shelves").innerHTML = GROUPS.map(
    (s, i) => `<section class="shelf"><div class="shelf-head"><h2>${s.title}</h2><span>${s.hint}</span></div>
      <div class="row">${GAMES.filter((g) => g.group === s.id).map((g) => cabinet(g, ls, i === 0)).join("")}</div></section>`,
  ).join("");
}
$("#lobby").addEventListener("click", (e) => {
  const b = e.target.closest("[data-play]");
  if (b) play(byId(b.dataset.play));
});

/* ── playing ── */
const stage = $("#stage");
const loader = $("#loader");
const turn = $("#turn");
let now = null; // { game, run, ready, okay, lobbyScroll, wake }
let quitting = false;

const howList = (g) => `<ul class="how">${g.how.map(([i, t]) => `<li><span aria-hidden="true">${i}</span><span>${esc(t)}</span></li>`).join("")}</ul>`;

function play(game) {
  if (now || !game) return;
  now = { game, run: null, ready: false, okay: !!memo.seen[game.id], lobbyScroll: scrollY, wake: null };
  goFull(game); // must start inside the tap
  $("#bar-title").textContent = game.title;
  $("#lobby").hidden = true;
  stage.hidden = false;
  document.body.classList.add("playing");
  if (history.state?.play !== true) history.pushState({ play: true }, "");
  layout();
  start();
  keepAwake();
}

function start() {
  const { game } = now;
  now.ready = false;
  now.run?.close();
  loader.className = "";
  loader.hidden = false;
  loader.innerHTML = `<div class="intro" style="--c:${game.color};--i:${game.ink}">
      <div class="cover"><span class="plate">${esc(game.title)}</span>${cover(game, true)}</div>
      ${howList(game)}<div class="wait"></div></div>`;
  drawWait();
  const began = performance.now();
  const mine = now;
  now.run = openGame(game, $("#screen"), {
    onReady() {
      const rest = now === mine && now.okay ? Math.max(0, 1100 - (performance.now() - began)) : 0;
      setTimeout(() => {
        if (now !== mine) return;
        now.ready = true; // do not redraw here: a finger may already be on the start button
        maybeBegin();
      }, rest);
    },
    onFail(why) {
      if (now !== mine) return;
      showFail(why);
    },
  });
}
function drawWait() {
  const w = $(".wait", loader);
  if (!w) return;
  if (now.okay) w.innerHTML = `<div class="track"></div><p>게임을 켜는 중이에요</p>`;
  else {
    w.innerHTML = `<button type="button" class="coin">알겠어요, 시작!</button>`;
    $("button", w).addEventListener("click", () => {
      now.okay = true;
      goFull(now.game);
      drawWait();
      maybeBegin();
    });
  }
}
function maybeBegin() {
  if (!now?.ready || !now.okay || loader.hidden) return;
  memo.seen[now.game.id] = 1;
  memo.last = now.game.id;
  remember();
  loader.classList.add("out");
  const mine = now;
  setTimeout(() => {
    if (now === mine) loader.hidden = true;
  }, 260);
  hold();
  if (!now.run.paused) now.run.focus();
}
function showFail(why) {
  const text = {
    offline: ["인터넷이 끊겼어요", "와이파이나 데이터를 켜고 다시 눌러 주세요."],
    slow: ["게임이 늦게 켜져요", "인터넷이 느린 것 같아요. 다시 해 볼까요?"],
    missing: ["게임을 불러오지 못했어요", "잠시 뒤에 다시 눌러 주세요."],
  }[why];
  loader.className = "";
  loader.hidden = false;
  loader.innerHTML = `<div class="intro" style="grid-template-columns:1fr"><h2>${text[0]}</h2><p>${text[1]}</p><button type="button" class="coin">다시 켜기</button></div>`;
  $("button", loader).addEventListener("click", start);
}

/* one place decides whether the game should be running */
function hold() {
  if (!now?.run) return;
  const stop = sheet.open || !turn.hidden || document.hidden;
  if (stop) now.run.pause();
  else now.run.resume();
}
function layout() {
  if (!now) return;
  const up = isPortrait();
  stage.classList.toggle("side", !up);
  turn.hidden = !(touch() && up && now.game.hold === "land");
  hold();
}
addEventListener("resize", layout);
screen.orientation?.addEventListener?.("change", layout);
document.addEventListener("visibilitychange", () => {
  hold();
  if (!document.hidden) keepAwake();
});

async function keepAwake() {
  try {
    if (now) now.wake = await navigator.wakeLock?.request("screen");
  } catch {
    /* not supported: the phone may dim as usual */
  }
}

function quit() {
  if (!now) return;
  const { run, lobbyScroll, wake } = now;
  now = null;
  run?.close();
  wake?.release?.().catch(() => {});
  if (sheet.open) sheet.close();
  loader.hidden = true;
  stage.hidden = true;
  document.body.classList.remove("playing");
  $("#lobby").hidden = false;
  drawLobby();
  scrollTo(0, lobbyScroll);
  leaveFull();
}
// The phone's back button: ask first, then really leave.
addEventListener("popstate", () => {
  if (!now) return;
  if (quitting) {
    quitting = false;
    quit();
    return;
  }
  history.pushState({ play: true }, "");
  askLeave();
});
// Android leaves full screen first when "back" is pressed: treat it as wanting to stop.
document.addEventListener("fullscreenchange", () => {
  if (now && !document.fullscreenElement && loader.hidden && !sheet.open) askLeave();
});

/* ── sheets ── */
const sheet = $("#sheet");
let sheetDone = null;
function openSheet(html, wire, done) {
  if (sheet.open) sheet.close();
  sheet.innerHTML = `<div class="in">${html}</div>`;
  sheetDone = done || null;
  sheet.showModal();
  wire?.(sheet);
  hold();
}
sheet.addEventListener("close", () => {
  const f = sheetDone;
  sheetDone = null;
  f?.();
  hold();
});
sheet.addEventListener("click", (e) => {
  if (e.target === sheet || e.target.closest("[data-close]")) sheet.close();
});

function backToGame() {
  if (now) {
    goFull(now.game);
    now.run?.focus();
  }
}
function askLeave() {
  if (!now) return;
  if (!loader.hidden) return leave(); // nothing started yet
  openSheet(
    `<h2>${esc(now.game.title)}에서 나갈까요?</h2><p>${esc(now.game.keep)}</p>
     <div class="two"><button type="button" class="plain" data-x="leave">나가기</button><button type="button" class="coin" data-close autofocus>계속하기</button></div>`,
    (s) => $("[data-x=leave]", s).addEventListener("click", leave),
    backToGame,
  );
}
function leave() {
  sheetDone = null;
  if (history.state?.play) {
    quitting = true;
    history.back();
    // Leaving must always work, even if the step back lands somewhere unexpected.
    setTimeout(() => {
      if (!quitting) return;
      quitting = false;
      quit();
    }, 400);
  } else quit();
}
$("#btn-leave").addEventListener("click", askLeave);
$("#btn-how").addEventListener("click", () => {
  if (!now || !loader.hidden) return;
  openSheet(`<h2>${esc(now.game.title)} 조작법</h2>${howList(now.game)}<button type="button" class="coin" data-close autofocus>계속하기</button>`, null, backToGame);
});

/* ── tell a friend / put it on the home screen ── */
let toastTimer = 0;
function toast(text) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("on"), 2200);
}
const home = () => new URL("./", location.href).href.split(/[?#]/)[0];
$("#btn-share").addEventListener("click", async () => {
  const url = home();
  try {
    if (navigator.share) return void (await navigator.share({ title: "SEO 오락실", text: "우리가 만든 게임이야. 골라서 해 봐!", url }));
  } catch (err) {
    if (err.name === "AbortError") return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast("주소를 복사했어요. 대화창에 붙여 넣으세요");
  } catch {
    openSheet(`<h2>이 주소를 보내 주세요</h2><p style="user-select:all;-webkit-user-select:all">${esc(url)}</p><button type="button" class="coin" data-close>닫기</button>`);
  }
});

const ua = navigator.userAgent;
const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const insideApp = /KAKAOTALK|NAVER\(inapp|DaumApps|FBAN|FBAV|Instagram|Line\/|; wv\)/i.test(ua);
const installed = () => matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || navigator.standalone === true;
let prompt = null;
const installBtn = $("#btn-install");
installBtn.hidden = installed() || !touch();
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  prompt = e;
  installBtn.hidden = installed();
});
addEventListener("appinstalled", () => {
  installBtn.hidden = true;
  toast("홈 화면에 넣었어요");
});
installBtn.addEventListener("click", async () => {
  if (prompt) {
    const p = prompt;
    prompt = null;
    p.prompt();
    const r = await p.userChoice.catch(() => null);
    if (r?.outcome === "accepted") installBtn.hidden = true;
    return;
  }
  const steps = insideApp
    ? `<p>카카오톡이나 네이버 안에서는 앱으로 넣을 수 없어요. 먼저 ${ios ? "사파리" : "크롬이나 삼성 인터넷"}에서 열어 주세요.</p>
       <button type="button" class="plain" data-x="copy">주소 복사하기</button>`
    : ios
      ? `<ol class="steps"><li>사파리 아래쪽 <b>공유</b> 단추를 눌러요.</li><li><b>홈 화면에 추가</b>를 눌러요.</li></ol>`
      : `<ol class="steps"><li>크롬: 오른쪽 위 <b>⋮</b> → <b>홈 화면에 추가</b></li><li>삼성 인터넷: 아래 <b>≡</b> → <b>현재 페이지 추가</b> → <b>홈 화면</b></li></ol>`;
  openSheet(`<h2>홈 화면에 넣기</h2>${steps}<button type="button" class="coin" data-close>알겠어요</button>`, (s) =>
    $("[data-x=copy]", s)?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(home());
        toast("주소를 복사했어요");
      } catch {
        toast(home());
      }
    }),
  );
});

/* ── start ── */
if (history.state?.play) history.replaceState(null, ""); // reloaded while playing
drawLobby();
const lit = () => $(".sign").classList.add("sign-on");
if ($("#seo-studio-ident")) {
  new MutationObserver((_, o) => {
    if (!$("#seo-studio-ident")) {
      o.disconnect();
      lit();
    }
  }).observe(document.body, { childList: true });
} else lit();
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("./sw.js").catch(() => {});
document.documentElement.dataset.build = BUILD;
