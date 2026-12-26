/* Guarda só os arquivos do próprio app para abrir com sinal fraco. Nada de pedido ou dado de cliente entra aqui. */
const VERSAO = "gasagua-v5-4";
const ARQUIVOS = ["index.html", "cliente.html", "entregador.html", "painel.html", "css/estilo.css", "js/icones.js", "js/api.js", "js/base.js", "js/mapa.js", "js/clube.js", "js/cliente.js", "js/entregador.js", "js/painel.js", "js/menu.js", "leaflet/leaflet.js", "leaflet/leaflet.css", "fontes/baloo2.woff2", "fontes/jakarta.woff2", "img/p13.jpg", "img/p45.jpg", "img/agua-20l.jpg", "img/fardo-agua.jpg", "img/capa.jpg", "img/sem-foto.svg", "icones/cliente.svg", "icones/entregador.svg", "icones/painel.svg"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: "reload" }))))); self.skipWaiting() });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("gasagua-") && x !== VERSAO).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url), base = new URL("./", self.location).pathname; if (e.request.method !== "GET" || u.origin !== self.location.origin || !u.pathname.startsWith(base)) return;
  const nome = u.pathname.slice(base.length) || "index.html"; if (!ARQUIVOS.includes(nome)) return;
  e.respondWith(fetch(e.request.mode === "navigate" ? e.request : new Request(e.request, { cache: "no-cache" })).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSAO).then(x => x.put(nome, c)) } return r }).catch(() => caches.open(VERSAO).then(x => x.match(nome))));
});
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => l.length ? l[0].focus() : self.clients.openWindow("index.html"))) });
