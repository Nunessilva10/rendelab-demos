'use strict';
/* Peças usadas pelas duas telas: textos, ícones, folha que abre, aviso com Desfazer, cor da marca e WhatsApp. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n] || ''}</svg>`;
const rs = v => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', Number.isInteger(+v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const hr = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const dur = m => m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dm = d => { const x = Loja.data(d); return String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0') };
const diaTxt = (d, curto) => { const n = Loja.difDias(Loja.hoje(), d), s = SEMANA[Loja.data(d).getDay()]; return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : (curto ? s.slice(0, 3) : s) + ', ' + dm(d) };
const quando = a => diaTxt(a.dia) + ', às ' + hr(a.ini);
const horaTs = t => hr(Loja.minDe(t));
const pl = (n, um, mais) => n + ' ' + (n === 1 ? um : mais);
const primeiro = n => String(n || '').trim().split(' ')[0];
const porteNome = p => (PORTES.find(x => x.id === p) || {}).nome || '';
const pagNome = p => (PAGAMENTOS.find(x => x.id === p) || {}).nome || '';
const carroDe = a => a.modelo || porteNome(a.porte);
const foto = (n, alt = '', c = '') => `<img src="img/${n}.webp" alt="${esc(alt)}" class="${c}" loading="lazy" decoding="async">`;
const abre = () => { const h = Loja.horarioDe(Loja.hoje()); const m = Loja.min(); if (h && m < h.ab) return { on: false, t: 'Fechado agora, abre às ' + hr(h.ab) }; if (h && m < h.fe) return { on: true, t: 'Aberto agora, até ' + hr(h.fe) }; for (let i = 1; i < 15; i++) { const d = Loja.somaDia(Loja.hoje(), i), x = Loja.horarioDe(d); if (x) return { on: false, t: 'Fechado, abre ' + diaTxt(d) + ' às ' + hr(x.ab) } } return { on: false, t: 'Fechado' } };
const mapa = () => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(Loja.cfg.nome + ', ' + Loja.cfg.end);

/* ---------- WhatsApp: abre com o texto pronto, quem envia é a pessoa ---------- */
const zap = (fone, texto) => { const n = Loja.soNum(fone); return 'https://wa.me/' + (n ? (n.length <= 11 ? '55' + n : n) : '') + '?text=' + encodeURIComponent(texto) };
const msg = (tipo, a, mais = {}) => {
  const h = Loja.horarioDe(Loja.hoje()) || { fe: 1080 };
  const v = { nome: primeiro(a.nome) || 'tudo bem', carro: carroDe(a), loja: Loja.cfg.nome, fecha: hr(h.fe), total: a.total != null ? rs(a.total) : '', hora: a.ini != null ? hr(a.ini) : '', ...mais };
  return Loja.cfg.msg[tipo].replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
};
const fmtFone = v => { const n = Loja.soNum(v).slice(0, 11); if (n.length < 3) return n; if (n.length < 8) return `(${n.slice(0, 2)}) ${n.slice(2)}`; return `(${n.slice(0, 2)}) ${n.slice(2, n.length - 4)}-${n.slice(-4)}` };

/* ---------- cor da marca, ajustada para sempre dar leitura ---------- */
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = c => { const f = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2] };
const ctr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) };
const hexa = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
function tonar(cor, fundo, para, alvo) { let c = rgb(cor); for (let i = 0; i < 40 && ctr(c, fundo) < alvo; i++) c = c.map((v, k) => v + (para[k] - v) * .06); return hexa(c) }
function pintar() {
  const c = Loja.cfg.cor, r = document.documentElement.style;
  r.setProperty('--m', `light-dark(${tonar(c, [255, 255, 255], [0, 0, 0], 5)},${tonar(c, [23, 27, 32], [255, 255, 255], 5.6)})`);
  if (Loja.cfg.tema) document.documentElement.dataset.theme = Loja.cfg.tema; else delete document.documentElement.dataset.theme;
  document.title = Loja.cfg.nome;
  const t = $('meta[name=theme-color]'); if (t) t.content = tonar(c, [255, 255, 255], [0, 0, 0], 5);
}

/* ---------- aviso com Desfazer ---------- */
function aviso(lado, texto, desfazer, extra) {
  const t = $('.aviso', lado); clearTimeout(t._t);
  t.innerHTML = `<span>${esc(texto)}</span>` + (extra ? `<a href="${esc(extra.href)}" target="_blank" rel="noopener">${esc(extra.t)}</a>` : '') + (desfazer ? '<button type="button">Desfazer</button>' : '');
  t.hidden = false;
  const b = $('button', t); if (b) b.onclick = () => { desfazer(); t.hidden = true };
  const l = $('a', t); if (l) l.onclick = () => { extra.f && extra.f() };
  t._t = setTimeout(() => t.hidden = true, desfazer || extra ? 8000 : 4000);
}
/* ao mudar de tela, some o recado que não tem botão */
const limpaAviso = lado => { const t = $('.aviso', lado); if (!$('button,a', t)) t.hidden = true };
/* faz a mudança e já oferece desfazer */
function muda(lado, f, texto, extra) {
  const r = Loja.fazer(f); if (r.erro) { aviso(lado, r.erro); return null }
  const t = typeof texto === 'function' ? texto(r.r) : texto; if (t) aviso(lado, t, r.desfazer, typeof extra === 'function' ? extra(r.r) : extra); return r;
}

/* ---------- folha: painel que abre por cima ---------- */
function folha(lado, titulo, corpo, pe = '') {
  const f = $('.folha', lado), nova = f.hidden; if (nova) f._volta = document.activeElement;
  const y = !nova && f._tit === titulo ? $('.fo-c', f).scrollTop : 0; f._tit = titulo;
  f.innerHTML = `<div class="fo-f" data-a="fechar"></div><div class="fo" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><header><h2 tabindex="-1">${esc(titulo)}</h2><button class="bt k x" data-a="fechar" aria-label="Fechar">${ic('x')}</button></header><div class="fo-c">${corpo}</div>${pe ? `<footer>${pe}</footer>` : ''}</div>`;
  f.hidden = false; $('.tela', lado).inert = true; $('.fo-c', f).scrollTop = y; if (nova) $('h2', f).focus({ preventScroll: true });
}
function fechaFolha(lado) { const f = $('.folha', lado); if (f.hidden) return; f.hidden = true; f.innerHTML = ''; f._tit = ''; $('.tela', lado).inert = false; if (f._volta && document.contains(f._volta)) f._volta.focus({ preventScroll: true }) }
const folhaAberta = lado => !$('.folha', lado).hidden;

/* troca o conteúdo sem perder a rolagem nem o campo em que a pessoa está */
function troca(el, html, manter) {
  if (el._h === html) return; const rol = manter ? $$('[data-rol]', el).map(x => [x.dataset.rol, x.scrollTop, x.scrollLeft]) : [];
  const f = document.activeElement, id = f && el.contains(f) ? f.dataset.f || (f.dataset.a ? `${f.dataset.a}|${f.dataset.id || f.dataset.v || ''}` : '') : '';
  el.innerHTML = html; el._h = html;
  rol.forEach(([n, y, x]) => { const e = $(`[data-rol="${n}"]`, el); if (e) { e.scrollTop = y; e.scrollLeft = x } });
  if (id) { const [a, v] = id.split('|'); const n = v !== undefined ? $$(`[data-a="${a}"]`, el).find(x => (x.dataset.id || x.dataset.v || '') === v) : $(`[data-f="${a}"]`, el); if (n) n.focus({ preventScroll: true }) }
}
/* um só ouvinte por tela: cada botão diz o que faz em data-a */
function escuta(lado, acoes, campos) {
  lado.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || !lado.contains(b)) return; const f = acoes[b.dataset.a]; if (f) f(b.dataset, b, e) });
  const c = e => { const i = e.target.closest('[data-f]'); if (!i) return; const f = campos[i.dataset.f] || campos['*']; if (f) f(i, e.type) };
  lado.addEventListener('input', c); lado.addEventListener('change', c);
  lado.addEventListener('keydown', e => { if (e.key === 'Escape' && folhaAberta(lado)) { e.stopPropagation(); acoes.fechar() } });
}
const assinatura = () => `<a class="feito" href="https://rendelab.com" target="_blank" rel="noopener">Feito pela ${LOGO_RENDELAB}</a>`;
const vazio = (t, i = 'info') => `<div class="vazio">${ic(i)}<p>${t}</p></div>`;
const chave = (a, on, nome, d = '') => `<button type="button" class="sw" role="switch" aria-checked="${!!on}" aria-label="${esc(nome)}" data-a="${a}" ${d}></button>`;
