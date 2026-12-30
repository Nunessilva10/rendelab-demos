/* Funciona sem internet depois da primeira visita. Mudou algum arquivo? Aumente o número da versão. */
const VERSAO = "oficina-2026-12-30-3";
const ARQUIVOS = ["./", "estilo.css", "app.js", "dados.js", "icones.js", "manifest.webmanifest", "fontes/geist.woff2", "icones/icone-192.png", "fotos/capa.webp", "fotos/carro-corolla.webp", "fotos/carro-hb20.webp", "fotos/carro-onix.webp", "fotos/carro-polo.webp", "fotos/carro-strada.webp", "fotos/mecanico.webp", "fotos/servico-alinhamento.webp", "fotos/servico-arrefecimento.webp", "fotos/servico-velas.webp", "fotos/servico-fluido.webp", "fotos/servico-combustivel.webp", "fotos/servico-cabine.webp", "fotos/servico-bateria.webp", "fotos/servico-correia.webp", "fotos/servico-filtro.webp", "fotos/servico-freio.webp", "fotos/servico-motor.webp", "fotos/servico-oleo.webp", "fotos/servico-pneu.webp", "fotos/servico-suspensao.webp"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS))); self.skipWaiting() });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith("oficina-") && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, k)) } return r }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
