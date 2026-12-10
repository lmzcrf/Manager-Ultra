const CACHE = "fmu-shell-v1";
const ASSETS = [
  "./", "./index.html", "./styles.css", "./app.js", "./interface.js",
  "./career.js", "./clubs.js", "./players.js", "./tactics.js", "./match-engine.js",
  "./competitions.js", "./transfers.js", "./finance.js", "./training.js",
  "./artificial-intelligence.js", "./database.js", "./save-system.js", "./manifest.json", "./icon.svg"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
    if (response.ok) caches.open(CACHE).then(cache => cache.put(event.request, response.clone()));
    return response;
  }).catch(() => caches.match("./index.html"))));
});
