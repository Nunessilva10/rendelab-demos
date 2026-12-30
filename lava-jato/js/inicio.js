'use strict';
/* Liga tudo: link personalizado, uma ou duas telas, relógio e instalação no celular. */
(() => {
  Loja.abrir();
  const p = new URLSearchParams(location.search), nome = (p.get('nome') || '').trim().slice(0, 40), cor = (p.get('cor') || '').replace('#', '');
  if (nome || /^[0-9a-f]{6}$/i.test(cor)) Loja.fazer(e => { if (nome) e.cfg.nome = nome; if (/^[0-9a-f]{6}$/i.test(cor)) e.cfg.cor = '#' + cor.toLowerCase() });
  const cli = $('#cliente'), dono = $('#dono'), so = p.get('vista'), fixo = so === 'cliente' || so === 'dono', largo = matchMedia('(min-width:1100px)');
  let modo = fixo ? so : '';
  pintar();
  function barra() {
    const d = Loja.e.desvio, m = modo || (largo.matches ? 'dois' : 'cliente');
    $('#demo').innerHTML = `<span class="el">Demonstração${d ? `<span class="gd">, são ${hr(Loja.min())} no exemplo</span>` : '<span class="gd"> com dados fictícios</span>'}</span><div class="sg" role="group" aria-label="O que mostrar">${[['cliente', 'Cliente'], ['dono', 'Dono'], ...(largo.matches ? [['dois', 'Lado a lado']] : [])].map(([v, t]) => `<button data-m="${v}" aria-pressed="${m === v}">${t}</button>`).join('')}</div>`;
  }
  function mostra() {
    if (modo === 'dois' && !largo.matches) modo = '';
    const m = modo || (largo.matches ? 'dois' : 'cliente'); document.body.dataset.modo = m;
    cli.hidden = m === 'dono'; dono.hidden = m === 'cliente'; $('#demo').hidden = fixo; if (!fixo) barra();
    Cliente.aoMudar(); Painel.aoMudar();
  }
  Cliente.montar(cli); Painel.montar(dono); mostra();
  $('#demo').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { modo = b.dataset.m; mostra(); $$('.d-gr', dono).forEach(g => { const a = $('.ag', g); if (a) g.scrollTop = Math.max(0, parseInt(a.style.top) - 110) }) } });
  largo.addEventListener('change', mostra);
  Loja.aoMudar(() => { pintar(); Cliente.aoMudar(); Painel.aoMudar() });
  setInterval(() => { Cliente.atualizar(); Painel.atualizar(); if (!fixo) barra() }, 20000);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.instalar = e });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
