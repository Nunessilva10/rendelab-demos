/* Guarda os arquivos do app para abrir com sinal fraco. Busca a versão nova primeiro. */
const VERSAO = 'lavajato-v1';
const FOTOS = ['capa', 'espuma', 'roda', 'ducha', 'esponja', 'cera', 'secagem', 'banco', 'aspiracao', 'hatch', 'sedan', 'suv', 'moto', 'motor', 'couro', 'pet', 'pronto', 'cheirinho'].map(n => 'img/' + n + '.webp');
const ARQ = ['index.html', 'manifest.webmanifest', 'css/estilo.css', 'fontes/geist.woff2', 'icones/icone.svg', 'icones/icone-192.png', ...['icones', 'dados', 'base', 'cliente', 'painel', 'inicio'].map(n => 'js/' + n + '.js'), ...FOTOS];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQ))); self.skipWaiting() });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('lavajato-') && x !== VERSAO).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), b = new URL('./', self.location).pathname; if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(b)) return;
  const n = u.pathname.slice(b.length) || 'index.html'; if (!ARQ.includes(n)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSAO).then(x => x.put(n, c)) } return r }).catch(() => caches.open(VERSAO).then(x => x.match(n))));
});
