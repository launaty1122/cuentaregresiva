/* Hace que la app se pueda instalar y abra sin internet.
   Archivos propios: primero la red (para ver siempre la última versión), si no hay, la copia guardada.
   Fuentes de Google: primero la copia guardada. */
const CACHE = "cuanto-falta-v9";
const AV_CACHE = "cuanto-falta-avisos"; // la lista de pendientes que deja la app, y los avisos ya mandados
const BASE = ["./", "index.html", "css/app.css", "js/semestre.js", "js/app.js", "js/carrera.js", "js/avisos.js",
  "datos/matriz-G022-202301.js", "manifest.webmanifest", "iconos/icono-192.png", "iconos/icono-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== AV_CACHE).map(k => caches.delete(k))))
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

/* ───────── Avisos 15, 7 y 1 día antes ───────── */
const UMBRALES = [[15, 8], [7, 2], [1, 0]]; // [aviso, hasta cuántos días antes todavía vale mandarlo]
async function revisarAvisos() {
  const c = await caches.open(AV_CACHE);
  const r = await c.match("avisos/pendientes.json");
  if (!r) return;
  const { on, lista } = await r.json();
  if (!on || Notification.permission !== "granted") return;
  const er = await c.match("avisos/enviados.json");
  const env = er ? await er.json() : {};
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  for (const i of lista) {
    const [a, m, d] = i.f.split("-").map(Number);
    const n = Math.round((new Date(a, m - 1, d) - hoy) / 864e5);
    const u = UMBRALES.find(([hi, lo]) => n <= hi && n >= lo);
    if (!u) continue;
    const k = `${i.id}@${i.f}:${u[0]}`; // con la fecha: si la mueves, vuelve a avisar
    if (env[k]) continue;
    await self.registration.showNotification(
      n === 0 ? `Hoy: ${i.n}` : n === 1 ? `Mañana: ${i.n}` : `Faltan ${n} días: ${i.n}`,
      { body: `${i.t} · ${i.g}`, tag: i.id, icon: "iconos/icono-192.png", lang: "es" });
    env[k] = Date.now();
  }
  const viejo = Date.now() - 40 * 864e5;
  Object.keys(env).forEach(k => { if (env[k] < viejo) delete env[k]; });
  await c.put("avisos/enviados.json", new Response(JSON.stringify(env), { headers: { "Content-Type": "application/json" } }));
}
let cola = Promise.resolve(); // una revisión a la vez, para no avisar dos veces lo mismo
const revisar = () => (cola = cola.then(revisarAvisos).catch(() => {}));
self.addEventListener("periodicsync", e => { if (e.tag === "avisos") e.waitUntil(revisar()); });
self.addEventListener("message", e => { if (e.data === "revisar-avisos") e.waitUntil(revisar()); });
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws =>
    ws.length ? ws[0].focus() : self.clients.openWindow("./")));
});
