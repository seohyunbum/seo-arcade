// Local server that behaves like seohyunbum.github.io: /seo-arcade/ = this folder, every other
// path = the live games (or a local folder), all on ONE address so saves and iframes act as in real use.
//   node scripts/dev.mjs [port]
//   ARCADE_LOCAL="wave-arena=C:/path;YUNU_GAME=C:/ai-game-lab/dist" node scripts/dev.mjs
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.argv[2] || 4600);
const pub = path.join(root, process.env.ARCADE_DIST ? "dist" : "public");
const local = Object.fromEntries((process.env.ARCADE_LOCAL || "").split(";").filter(Boolean).map((s) => [s.slice(0, s.indexOf("=")), s.slice(s.indexOf("=") + 1)]));
const TYPES = { html: "text/html; charset=utf-8", js: "text/javascript", mjs: "text/javascript", css: "text/css", svg: "image/svg+xml", webp: "image/webp", png: "image/png", jpg: "image/jpeg", ico: "image/x-icon", woff2: "font/woff2", json: "application/json", webmanifest: "application/manifest+json", mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", glb: "model/gltf-binary", txt: "text/plain" };
const memory = new Map();

function file(res, dir, rel) {
  let f = path.normalize(path.join(dir, decodeURIComponent(rel)));
  if (!f.startsWith(path.normalize(dir))) return res.writeHead(403).end();
  if (rel === "" || rel.endsWith("/")) f = path.join(f, "index.html");
  fs.readFile(f, (err, buf) => {
    if (err) return res.writeHead(404, { "content-type": "text/plain" }).end("not found");
    const ext = path.extname(f).slice(1);
    if (dir === pub && ["html", "js", "css"].includes(ext)) buf = Buffer.from(buf.toString("utf8").replaceAll("__BUILD__", "dev"));
    res.writeHead(200, { "content-type": TYPES[ext] || "application/octet-stream", "cache-control": "no-store" }).end(buf);
  });
}
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  const [, repo, ...rest] = u.pathname.split("/");
  if (!repo) return res.writeHead(302, { location: "/seo-arcade/" }).end();
  if (repo === "seo-arcade") return file(res, pub, rest.join("/"));
  if (local[repo]) return file(res, local[repo], rest.join("/"));
  try {
    if (!memory.has(u.pathname)) {
      const r = await fetch(`https://seohyunbum.github.io${u.pathname}`);
      memory.set(u.pathname, { s: r.status, t: r.headers.get("content-type") || "", b: Buffer.from(await r.arrayBuffer()) });
    }
    const m = memory.get(u.pathname);
    res.writeHead(m.s, { "content-type": m.t }).end(m.b);
  } catch {
    res.writeHead(502).end();
  }
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}/seo-arcade/`));
