/* Mapa da entrega, isolado do resto. O caminho da moto é SIMULADO: na versão de verdade
 * entra a posição do celular do entregador, enviada só enquanto o pedido está na rua. */
const Mapa = (function () {
  const VIAGEM = 150e3;   // na demonstração a entrega leva 2 minutos e meio
  const R = [[168, 200], [168, 146], [336, 146], [336, 80], [458, 80]];
  let timer = null, mapa = null, moto = null, falhou = false;
  const parte = p => p.st === "entregue" ? 1 : p.st === "rota" ? Math.min(.95, Math.max(.03, (Date.now() - p.saiu) / VIAGEM)) : 0;
  function ponto(l, t) { const d = l.slice(1).map((b, i) => Math.hypot(b[0] - l[i][0], b[1] - l[i][1])); let r = t * d.reduce((a, x) => a + x, 0); for (let i = 0; i < d.length; i++) { if (r <= d[i] || i === d.length - 1) { const k = d[i] ? Math.min(1, r / d[i]) : 0; return [l[i][0] + (l[i + 1][0] - l[i][0]) * k, l[i][1] + (l[i + 1][1] - l[i][1]) * k] } r -= d[i] } }
  function frase(p) { if (p.st !== "rota") return ["Separando seu pedido", "A moto aparece aqui quando sair"]; const m = Math.ceil((1 - parte(p)) * 14); return parte(p) >= .95 ? ["Está quase no seu portão", "Já separe o vasilhame vazio"] : ["Chega em uns " + m + " min", "Posição simulada nesta demonstração"] }
  function limpa() { clearInterval(timer); timer = null; if (mapa) { try { mapa.remove() } catch (e) {} mapa = null; moto = null } }
  function desenho(el) {
    const pts = R.map(q => q.join()).join(" ");
    el.innerHTML = '<svg viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Desenho do caminho da entrega"><rect width="600" height="300" fill="#DDEBE6"/><path d="M556 0H600V300H574Q548 150 556 0Z" fill="#8FD3D3"/><g fill="#F3F8F5"><rect x="14" y="14" width="136" height="112" rx="22"/><rect x="186" y="14" width="132" height="112" rx="22"/><rect x="354" y="100" width="182" height="50" rx="22"/><rect x="354" y="14" width="140" height="46" rx="20"/><rect x="14" y="166" width="118" height="44" rx="20"/><rect x="186" y="166" width="150" height="120" rx="22"/><rect x="354" y="166" width="182" height="120" rx="22"/><rect x="14" y="248" width="136" height="60" rx="20"/></g><g fill="#BFE0C6"><rect x="200" y="182" width="58" height="46" rx="16"/><circle cx="420" cy="230" r="26"/><circle cx="62" cy="62" r="22"/></g>' +
      '<polyline points="' + pts + '" fill="none" stroke="#0E4A50" stroke-opacity=".18" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><polyline points="' + pts + '" fill="none" stroke="#F0561D" stroke-width="5" stroke-dasharray="2 11" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '<span class="pino loja">' + ico("store", 17) + '</span><span class="pino casa">' + ico("home", 17) + '</span><span class="pino moto">' + ico("bike", 21) + "</span>";
    const poe = (s, q) => { const c = el.clientWidth, a = el.clientHeight, k = Math.max(c / 600, a / 300), n = el.querySelector(s); n.style.left = (c - 600 * k) / 2 + q[0] * k + "px"; n.style.top = (a - 300 * k) / 2 + q[1] * k + "px" };
    poe(".loja", R[0]); poe(".casa", R[R.length - 1]); return t => poe(".moto", ponto(R, t));
  }
  function real(el, loja, destino) {
    const a = loja.coord, b = destino, r = [a, [a[0], a[1] + (b[1] - a[1]) * .35], [a[0] + (b[0] - a[0]) * .5, a[1] + (b[1] - a[1]) * .42], [a[0] + (b[0] - a[0]) * .6, a[1] + (b[1] - a[1]) * .85], b];
    el.innerHTML = '<div class="folhas"></div>'; mapa = L.map(el.firstChild, { zoomControl: false, scrollWheelZoom: false }); mapa.attributionControl.setPrefix(false);
    const t = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "© colaboradores do OpenStreetMap" }); return { r, t };
  }
  function monta(el, p, loja) {
    limpa(); const destino = api.lugar(p.end.bairro); let anda;
    /* aberto por dois cliques (file://) o OpenStreetMap recusa as imagens, então já usa o desenho */
    if (!falhou && typeof L !== "undefined" && /^https?:$/.test(location.protocol) && navigator.onLine) {
      const { r, t } = real(el, loja, destino); let erros = 0;
      t.on("tileerror", () => { if (++erros === 3) { falhou = true; monta(el, p, loja) } }); t.addTo(mapa);
      const pino = (c, i, n) => L.divIcon({ className: "", html: '<span class="pino solto ' + c + '">' + ico(i, n) + "</span>", iconSize: [38, 38], iconAnchor: [19, 19] });
      L.polyline(r, { color: "#F0561D", weight: 5, dashArray: "2 11", lineCap: "round" }).addTo(mapa); L.marker(r[0], { icon: pino("loja", "store", 17) }).addTo(mapa); L.marker(destino, { icon: pino("casa", "home", 17) }).addTo(mapa);
      moto = L.marker(r[0], { icon: pino("moto", "bike", 21), zIndexOffset: 500 }).addTo(mapa); mapa.fitBounds(L.latLngBounds(r), { paddingTopLeft: [40, 40], paddingBottomRight: [40, 96] }); anda = t => moto && moto.setLatLng(ponto(r, t));
    } else anda = desenho(el);
    const f = document.createElement("div"); f.className = "placa"; el.appendChild(f);
    const passo = () => { if (!el.isConnected) return limpa(); anda(parte(p)); const [a, b] = frase(p); f.innerHTML = "<b>" + esc(a) + "</b><span>" + esc(b) + "</span>" };
    passo(); if (p.st === "rota") timer = setInterval(passo, 1000);
  }
  return { monta, limpa };
})();
