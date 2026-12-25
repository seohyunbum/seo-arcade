import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { GAMES, GROUPS, byId, gameUrl, recordOf } from "../public/games.js";

const pub = new URL("../public/", import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, pub), "utf8");
const box = (o) => {
  const k = Object.keys(o);
  return { length: k.length, key: (i) => k[i] ?? null, getItem: (x) => (x in o ? o[x] : null) };
};

test("every game has what the lobby, the start screen and the leave sheet need", () => {
  assert.equal(GAMES.length, 8);
  assert.equal(new Set(GAMES.map((g) => g.id)).size, 8);
  for (const g of GAMES) {
    assert.match(g.path, /^\/[\w-]+\/$/, g.id);
    assert.ok(["port", "land"].includes(g.hold), g.id);
    assert.ok(GROUPS.some((s) => s.id === g.group), g.id);
    assert.equal(g.how.length, 3, g.id);
    assert.ok(g.keep && g.line && g.time, g.id);
    assert.ok(fs.existsSync(new URL(`covers/${g.id}.webp`, pub)), `${g.id} cover`);
    assert.equal(gameUrl(g), `${g.path}?seoIdent=off`);
  }
});

test("the how-to text never talks about a keyboard or mouse", () => {
  for (const g of GAMES) for (const [, t] of g.how) assert.doesNotMatch(t, /키보드|마우스|WASD|클릭/i, g.id);
});

test("records are read from each game's own save, and broken saves never throw", () => {
  const ls = box({
    "last-squad.save": JSON.stringify({ stars: { "1-1": 3, "1-2": 1, "1-3": 0 } }),
    "maze.best.20x14": "31.42",
    "maze.best.30x21": "80.1",
    wavearena_records_v1: JSON.stringify({ bestLevel: 57.8 }),
    "brick86-best": "12",
    "brickdex-met-0": String(0b1011),
    "brickdex-met-1": "1",
    "ai-game-lab:nickname-v1": "아무개",
    blaster_lab_save_p1: JSON.stringify({ blasters: [1, 2] }),
  });
  const seen = Object.fromEntries(GAMES.map((g) => [g.id, recordOf(g, ls)]));
  assert.deepEqual(seen, {
    squad: "2챕터 돌파", maze: "가장 빨리 31.4초", wave: "최고 난이도 57", mecha86: "최고 12대 쓰러뜨림",
    village: "모험가 아무개", city: "도감 4 / 36", blaster: "내 블래스터 2개", mafia: null,
  });
  const junk = box(Object.fromEntries(["last-squad.save", "maze.best.x", "wavearena_records_v1", "brick86-best", "brickdex-met-0", "blaster_lab_save_p1"].map((k) => [k, "{oops"])));
  for (const g of GAMES) assert.equal(recordOf(g, junk), null, g.id);
  for (const g of GAMES) assert.equal(recordOf(g, box({})), null, g.id);
});

test("the SEO LAB intro is the shared original, loaded first and not stopped by our styles", () => {
  const body = read("studio-ident.js").replaceAll("\r", "");
  assert.equal(crypto.createHash("sha256").update(body).digest("hex"), "0fd6af04ef436fbe6d8d69bb4edaa05dee9d18180030945f2e81499fa17a7cc9");
  const html = read("index.html");
  assert.ok(html.indexOf("studio-ident.js") > 0 && html.indexOf("studio-ident.js") < html.indexOf('<main id="lobby"'));
  const reduce = read("style.css").split("prefers-reduced-motion")[1] || "";
  assert.doesNotMatch(reduce, /(^|[\s{}])\*[\s,{:]/); // a blanket "* { animation: none }" would hide the intro
});

test("offline list holds every file the lobby uses", () => {
  const sw = read("sw.js");
  const listed = [...sw.matchAll(/"(\.\/[^"]*)"/g)].map((m) => m[1].split("?")[0]);
  for (const f of listed) if (f !== "./") assert.ok(fs.existsSync(new URL(f, pub)), f);
  for (const g of GAMES) assert.ok(listed.includes(`./covers/${g.id}.webp`), g.id);
  for (const f of ["style.css", "app.js", "games.js", "stage.js", "studio-ident.js", "carpet.svg", "fonts/arcade-800.woff2", "fonts/arcade-500.woff2"]) assert.ok(listed.includes(`./${f}`), f);
});

test("app info and icons are complete", () => {
  const m = JSON.parse(read("manifest.webmanifest"));
  assert.equal(m.name, "SEO 오락실");
  for (const i of m.icons) {
    const png = fs.readFileSync(new URL(i.src, pub));
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, i.sizes, i.src);
  }
  assert.ok(m.icons.some((i) => i.purpose === "maskable"));
});

test("our font holds every Korean letter written in the app", () => {
  const texts = ["index.html", "app.js", "games.js"].map(read).join("");
  const need = [...new Set(texts.match(/[가-힣]/g))].sort().join("");
  assert.equal(need, read("fonts/letters.txt").trim(), "run: python scripts/fonts.py");
});

test("the deploy build stamps the cache name", () => {
  execFileSync(process.execPath, [fileURLToPath(new URL("../scripts/build.mjs", import.meta.url))], { env: { ...process.env, GITHUB_SHA: "abcdef1234567890" } });
  const sw = fs.readFileSync(new URL("../dist/sw.js", import.meta.url), "utf8");
  assert.match(sw, /seo-arcade-abcdef1234"/);
  assert.doesNotMatch(sw, /__BUILD__/);
});

test("nothing private is in the public pages", () => {
  for (const f of ["index.html", "app.js", "games.js", "stage.js", "sw.js", "manifest.webmanifest"]) {
    assert.doesNotMatch(read(f), /@gmail|workers\.dev|token|password/i, f);
  }
  assert.equal(byId("nope"), null);
});
