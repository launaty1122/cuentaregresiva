/* Hace que la app se pueda instalar y abra sin internet.
   Archivos propios: primero la red (para ver siempre la última versión), si no hay, la copia guardada.
   Fuentes de Google: primero la copia guardada. */
const CACHE = "cuanto-falta-v4";
const BASE = ["./", "index.html", "css/app.css", "js/semestre.js", "js/app.js", "js/carrera.js",
  "datos/matriz-G022-202301.js", "manifest.webmanifest", "iconos/icono-192.png", "iconos/icono-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const url = new URL(r.url);
  if (url.hostname.endsWith("fonts.googleapis.com") || url.hostname.endsWith("fonts.gstatic.com")) {
    e.respondWith(caches.match(r).then(g => g || fetch(r).then(res => {
      const copia = res.clone(); caches.open(CACHE).then(c => c.put(r, copia)); return res;
    })));
    return;
  }
  if (url.origin !== location.origin) return;
  // no-cache: pregunta siempre al servidor si hay versión nueva, para que los cambios lleguen enseguida
  e.respondWith(fetch(r, { cache: "no-cache" }).then(res => {
    if (res.ok) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(r, copia)); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true })
    .then(g => g || (r.mode === "navigate" ? caches.match("index.html") : undefined))));
});
