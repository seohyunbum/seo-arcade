// Offline lobby. The build stamp is written at deploy time, so every deploy gets a fresh cache.
// Games are outside this scope: each one brings its own offline support (or needs the internet).
const CACHE = "seo-arcade-__BUILD__";
const SHELL = [
  "./", "./style.css?v=__BUILD__", "./app.js?v=__BUILD__", "./games.js", "./stage.js", "./studio-ident.js",
  "./carpet.svg", "./manifest.webmanifest", "./fonts/arcade-800.woff2", "./fonts/arcade-500.woff2",
  "./icons/icon-192.png", "./icons/icon-180.png",
  "./covers/squad.webp", "./covers/maze.webp", "./covers/wave.webp", "./covers/mecha86.webp",
  "./covers/village.webp", "./covers/city.webp", "./covers/blaster.webp", "./covers/mafia.webp",
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith("seo-arcade-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  // The page itself: newest first, but never wait more than 3 seconds on a weak signal.
  if (request.mode === "navigate") {
    e.respondWith(
      Promise.race([fetch(request), new Promise((_, no) => setTimeout(no, 3000, new Error("slow")))])
        .then((r) => (r.ok ? r : Promise.reject(new Error("bad"))))
        .catch(() => caches.match("./").then((r) => r || fetch(request))),
    );
    return;
  }
  e.respondWith(caches.open(CACHE).then((c) => c.match(request)).then((r) => r || fetch(request)));
});
