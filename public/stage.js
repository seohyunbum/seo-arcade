// Runs one game in a same-origin iframe: full screen + rotation, load / fail detection,
// a real pause (animation frames and sound stop), and clean leaving so the game's own
// "page is closing" autosave runs.
import { gameUrl } from "./games.js";

const SLOW_MS = 25000;
export const touch = () => matchMedia("(pointer: coarse)").matches;

export function isPortrait() {
  // On phones the on-screen keyboard shrinks the window, so ask the screen itself first.
  if (touch() && screen.orientation?.type) return screen.orientation.type.startsWith("portrait");
  return innerHeight > innerWidth;
}

export async function goFull(game) {
  if (!touch() || !game.full) return;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: "hide" });
  } catch {
    /* not allowed here (iPhone): the turn-your-phone notice covers it */
  }
  try {
    await screen.orientation?.lock?.(game.hold === "land" ? "landscape" : "portrait");
  } catch {
    /* same */
  }
}

export async function leaveFull() {
  try {
    screen.orientation?.unlock?.();
  } catch {
    /* nothing to undo */
  }
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
  } catch {
    /* already out */
  }
}

export function openGame(game, holder, { onReady, onFail }) {
  const frame = document.createElement("iframe");
  frame.title = game.title;
  // The arcade owns full screen: a game asking for it again would hide the leave button.
  frame.allow = "autoplay; screen-wake-lock; gamepad; accelerometer; gyroscope; clipboard-write; fullscreen 'none'";
  const sounds = new Set();
  const media = new Set();
  let held = null;
  let lost = false; // one of the game's own scripts never arrived
  let done = false;
  let dead = false;

  const win = () => {
    try {
      const w = frame.contentWindow;
      return w && w.location.pathname === game.path ? w : null;
    } catch {
      return null; // browser error page
    }
  };

  const ours = (w, src) => !!src && new URL(src, w.location.href).origin === location.origin;
  // The page can arrive and its scripts not (signal lost halfway): that is a dead game, not a started one.
  const scriptsCame = (w) =>
    !lost &&
    [...w.document.scripts].every((el) => {
      const seen = ours(w, el.src) && w.performance.getEntriesByName(el.src)[0];
      return !seen || seen.decodedBodySize > 0;
    });

  // Runs as soon as the game's document exists, before most of its scripts.
  function dress(w) {
    const d = w.document;
    if (!d.documentElement) return false;
    if (!d.getElementById("arcade-skin")) {
      const st = d.createElement("style");
      st.id = "arcade-skin";
      st.textContent = game.skin || "";
      (d.head || d.documentElement).append(st);
    }
    if (!w.__arcade) {
      w.__arcade = true;
      // The frame shares the phone's back button with us. A game that adds or removes history
      // steps (the village does) would swallow "back" and block leaving, so those are ours only.
      const h = w.history;
      h.pushState = (state, title, url) => h.replaceState(state, title, url);
      h.back = h.forward = h.go = () => {};
      w.addEventListener("error", (e) => {
        if (e.target?.tagName === "SCRIPT" && ours(w, e.target.src)) lost = true;
      }, true);
      for (const k of ["AudioContext", "webkitAudioContext"]) {
        const Real = w[k];
        if (!Real) continue;
        w[k] = class extends Real {
          constructor(...a) {
            super(...a);
            sounds.add(this);
          }
        };
      }
      const proto = w.HTMLMediaElement?.prototype;
      if (proto) {
        const play = proto.play;
        proto.play = function (...a) {
          media.add(this);
          return play.apply(this, a);
        };
      }
    }
    return true;
  }

  const early = setInterval(() => {
    const w = win();
    if (w && dress(w) && w.document.readyState === "complete") clearInterval(early);
  }, 30);
  const slow = setTimeout(() => fail("slow"), SLOW_MS);

  function fail(why) {
    if (done || dead) return;
    done = true;
    clearInterval(early);
    clearTimeout(slow);
    onFail(why);
  }

  frame.addEventListener("load", () => {
    if (dead) return;
    const w = win();
    if (done) return void (w && dress(w)); // the game reloaded itself (a new version arrived)
    const status = w?.performance?.getEntriesByType?.("navigation")[0]?.responseStatus || 200;
    if (!w || status >= 400 || !scriptsCame(w)) return fail(navigator.onLine === false ? "offline" : "missing");
    dress(w);
    done = true;
    clearTimeout(slow);
    onReady();
  });
  frame.src = gameUrl(game);
  holder.append(frame);

  return {
    frame,
    focus() {
      frame.focus();
      win()?.focus();
    },
    pause() {
      const w = win();
      if (held || !w) return;
      const queue = [];
      const raf = w.requestAnimationFrame;
      w.requestAnimationFrame = (cb) => {
        queue.push(cb);
        return -queue.length;
      };
      const quiet = [...sounds].filter((c) => c.state === "running");
      quiet.forEach((c) => c.suspend().catch(() => {}));
      const stopped = [...media].filter((m) => !m.paused);
      stopped.forEach((m) => m.pause());
      held = { w, queue, raf, quiet, stopped };
    },
    resume() {
      if (!held) return;
      const { w, queue, raf, quiet, stopped } = held;
      held = null;
      w.requestAnimationFrame = raf;
      queue.forEach((cb) => raf.call(w, cb));
      quiet.forEach((c) => c.resume().catch(() => {}));
      stopped.forEach((m) => m.play().catch(() => {}));
    },
    get paused() {
      return !!held;
    },
    close() {
      dead = true;
      clearInterval(early);
      clearTimeout(slow);
      sounds.forEach((c) => c.close?.().catch?.(() => {}));
      frame.remove(); // fires pagehide inside the game → its own autosave
    },
  };
}
