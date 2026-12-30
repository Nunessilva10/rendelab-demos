'use strict';
/* Tela do cliente: início, agendar em 3 passos, acompanhar, lavagens, fidelidade e conta. */
const Cliente = (() => {
  let L, V = { t: 'inicio' }, R = null, fErro = {};
  const eu = () => Loja.cliente(Loja.e.eu);
  const minhas = () => Loja.e.ags.filter(a => a.cli === eu().id);
  const ativas = () => minhas().filter(a => ['agendado', 'recebido', 'lavando', 'acabamento', 'pronto'].includes(a.et) && a.dia >= Loja.hoje()).sort((a, b) => (Loja.noBox(b) || b.et === 'pronto') - (Loja.noBox(a) || a.et === 'pronto') || a.dia.localeCompare(b.dia) || a.ini - b.ini);
  const servs = () => Loja.e.servicos.filter(s => !s.off), exts = () => Loja.e.extras.filter(s => !s.off);
  const ir = (t, mais = {}) => { V = { t, ...mais }; fechaFolha(L); desenha(true) };

  /* ---------- pedaços ---------- */
  const barra = () => { const n = [['inicio', 'house', 'Início'], ['lavagens', 'car-front', 'Lavagens'], ['fidelidade', 'gift', 'Fidelidade'], ['conta', 'user', 'Conta']]; return `<nav class="c-nav" aria-label="Menu do cliente">${n.map(([t, i, x]) => `<button data-a="ir" data-v="${t}" ${V.t === t ? 'aria-current="page"' : ''}>${ic(i)}<span>${x}</span></button>`).join('')}</nav>` };
  const topo = (t, volta, sub = '') => `<header class="c-top"><button class="bt k x" data-a="${volta}" aria-label="Voltar">${ic('chevron-left')}</button><div><h1>${t}</h1>${sub ? `<p class="m s">${sub}</p>` : ''}</div></header>`;
  const passos = a => { const i = ETAPAS.indexOf(a.et); return `<div class="c-pas" role="img" aria-label="Etapa: ${NOME_ETAPA[a.et]}">${[0, 1, 2, 3, 4].map(k => `<i class="${k < i ? 'ok' : k === i ? 'ag' : ''}"></i>`).join('')}</div>` };
  const frase = a => {
    const f = hr(Loja.teto(Loja.fimPrevisto(a), 5));
    if (a.et === 'agendado') return a.aviso ? `Deve começar por volta das ${hr(a.aviso.ini)}` : cap(quando(a));
    if (a.et === 'recebido') return `Já está com a gente. Pronto por volta das ${f}`;
    if (a.et === 'lavando' || a.et === 'acabamento') return `Pronto por volta das ${f}`;
    return 'Pode vir buscar';
  };
  const titulo = a => ({ agendado: 'Lavagem marcada', recebido: 'Seu carro chegou', lavando: 'Seu carro está na lavagem', acabamento: 'Últimos detalhes', pronto: 'Seu carro está pronto' }[a.et]);
  const fotoEtapa = a => a.porte === 'moto' ? 'moto' : { lavando: 'espuma', acabamento: 'secagem', pronto: 'pronto' }[a.et] || a.porte;
  const cartaoAtivo = a => `<button class="c-at ${a.et}" data-a="ver" data-id="${a.id}">${foto(fotoEtapa(a), '', 'ft')}<span class="tx"><b>${a.et === 'pronto' ? ic('circle-check') : ''}${titulo(a)}</b><span class="m">${esc(frase(a))}</span>${passos(a)}</span>${ic('chevron-right')}</button>`;

  /* ---------- início ---------- */
  function inicio() {
    const c = eu(), at = ativas(), ab = abre(), car = c.carros[0], ult = Loja.visitas(c)[0], n = Loja.cfg.fidelidade;
    return `<div class="c-rol" data-rol="i"><div class="c-capa">${foto('capa', 'Lavador com jato de água ao lado de um carro branco')}</div>
    <div class="c-folha"><div class="c-loja"><span class="c-logo">${ic('droplets')}</span><div><h1>${esc(Loja.cfg.nome)}</h1><button class="c-ab" data-a="loja"><i class="${ab.on ? 'on' : ''}"></i>${ab.t}${ic('chevron-right')}</button></div></div>
    ${at.map(cartaoAtivo).join('')}
    <button class="bt g l" data-a="novo">${ic('calendar-plus')}Agendar lavagem</button>
    ${c.gratis ? `<button class="c-lin mk" data-a="usar">${ic('gift')}<span><b>Você tem ${pl(c.gratis, 'lavagem completa grátis', 'lavagens completas grátis')}</b><span class="m">Toque para marcar</span></span>${ic('chevron-right')}</button>` : ''}
    <h2>Escolha a lavagem</h2>
    <div class="c-gr">${servs().map(s => { const p = car && s.preco[car.porte] != null ? s.preco[car.porte] : Math.min(...Object.values(s.preco).filter(v => v != null)), d = car && s.min[car.porte]; return `<button class="c-sv" data-a="novo" data-id="${s.id}">${foto(s.foto, s.nome)}<b>${esc(s.nome)}</b><span class="n"><strong>${rs(p)}</strong>${d ? ` · ${dur(d)}` : ''}</span></button>` }).join('')}</div>
    ${car ? `<p class="m s c-obs">Preços para ${esc(car.modelo)} (${porteNome(car.porte)}).</p>` : ''}
    ${ult ? `<button class="c-lin" data-a="repetir" data-id="${ult.id}">${ic('repeat')}<span><b>Repetir a última</b><span class="m">${esc(ult.servNome)}, ${diaTxt(ult.dia)}</span></span>${ic('chevron-right')}</button>` : ''}
    <button class="c-lin" data-a="ir" data-v="fidelidade">${ic('gift')}<span><b class="n">${c.selos} de ${n} selos</b><span class="m">${n - c.selos === 1 ? 'Falta 1 lavagem' : `Faltam ${n - c.selos} lavagens`} para ganhar uma completa</span></span>${ic('chevron-right')}</button>
    ${pe()}</div></div>${barra()}`;
  }
  const pe = () => `<footer class="c-pe"><p>Demonstração com dados fictícios, guardados só neste aparelho.</p>${assinatura()}</footer>`;

  /* ---------- agendar ---------- */
  function comecar(mais = {}) {
    const c = eu(), k = c.carros[0];
    R = { passo: 1, carro: k ? k.id : 0, porte: k ? k.porte : '', serv: '', extras: [], dia: '', ini: null, busca: false, end: c.end, nome: c.nome, fone: c.fone, modelo: k ? k.modelo : '', placa: k ? k.placa : '', pag: 'pix', gratis: false, ...mais };
    if (R.serv && Loja.servico(R.serv).preco[R.porte] == null) R.serv = ''; fErro = {}; ir('agendar');
  }
  const orc = () => Loja.orcar(R);
  function rodape(txt, a, pronto) {
    const o = orc();
    return `<div class="c-fim"><button class="c-tot" data-a="resumo" ${o.ok ? '' : 'disabled'}><strong class="n">${o.ok ? rs(o.total) : 'R$ 0'}</strong><span class="m s">${o.ok ? `${dur(o.min)}, ver resumo` : 'Escolha a lavagem'}</span></button><button class="bt g l" data-a="${a}" ${pronto ? '' : 'aria-disabled="true"'}>${txt}</button></div>`;
  }
  const trilha = () => `<ol class="c-tri">${['Lavagem', 'Horário', 'Seus dados'].map((t, i) => `<li><button data-a="passo" data-v="${i + 1}" ${i + 1 > R.passo ? 'disabled' : ''} ${i + 1 === R.passo ? 'aria-current="step"' : ''}><i></i>${i + 1}. ${t}</button></li>`).join('')}</ol>`;
  function agendar() { return `${topo('Agendar lavagem', 'passoVolta')}${trilha()}<div class="c-rol pd" data-rol="p${R.passo}">${[p1, p2, p3][R.passo - 1]()}</div>${R.passo === 1 ? rodape('Escolher horário', 'p2', orc().ok) : R.passo === 2 ? rodape('Continuar', 'p3', R.ini != null) : rodape('Confirmar', 'confirmar', true)}` }

  function p1() {
    const c = eu(), moto = R.porte === 'moto';
    return `<h2>Qual é o carro?</h2>
    ${c.carros.length ? `<div class="c-chs">${c.carros.map(k => `<button class="ch" data-a="carro" data-id="${k.id}" aria-pressed="${R.carro === k.id}">${esc(k.modelo)}</button>`).join('')}<button class="ch" data-a="carro" data-id="0" aria-pressed="${!R.carro}">${ic('plus')}Outro</button></div>` : ''}
    ${R.carro ? '' : `<div class="c-por">${PORTES.map(p => `<button data-a="porte" data-v="${p.id}" aria-pressed="${R.porte === p.id}">${foto(p.id, p.nome)}<b>${p.nome}</b><span class="m">${p.ex}</span></button>`).join('')}</div>`}
    <h2>Qual lavagem?</h2>
    <div class="c-ops">${servs().map(s => {
      const pr = R.porte ? s.preco[R.porte] : null; if (R.porte && pr == null) return '';
      return `<div class="c-op ${R.serv === s.id ? 'on' : ''}"><button data-a="serv" data-v="${s.id}" aria-pressed="${R.serv === s.id}">${foto(s.foto, s.nome)}<span class="tx"><b>${esc(s.nome)}</b><span class="m">${esc(s.desc)}</span><span class="n"><strong>${R.porte ? rs(pr) : 'a partir de ' + rs(Math.min(...Object.values(s.preco).filter(v => v != null)))}</strong>${R.porte ? ' · ' + dur(s.min[R.porte]) : ''}</span></span><i class="ra">${ic('check')}</i></button><button class="lk" data-a="inclui" data-v="${s.id}">Ver o que inclui</button></div>` }).join('')}</div>
    ${moto ? '<p class="m s c-obs">A higienização interna e os extras são só para carro.</p>' : `<h2>Quer acrescentar algo?</h2><div class="c-exs">${exts().map(x => `<button data-a="extra" data-v="${x.id}" aria-pressed="${R.extras.includes(x.id)}">${foto(x.foto)}<span class="tx"><b>${esc(x.nome)}</b><span class="m n">+ ${rs(x.preco)}${x.min ? `, mais ${dur(x.min)}` : ''}</span></span><i class="ra q">${ic('check')}</i></button>`).join('')}</div>`}`;
  }
  function blocoHoras(l, sel, a = 'hora') {
    const g = [['Manhã', l.filter(v => v.ini < 720)], ['Tarde', l.filter(v => v.ini >= 720)]];
    return g.filter(x => x[1].length).map(([t, v]) => `<h3>${t}</h3><div class="c-hs">${v.map(x => `<button data-a="${a}" data-v="${x.ini}" aria-pressed="${sel === x.ini}">${hr(x.ini)}</button>`).join('')}</div>`).join('');
  }
  function tiraDias(sel, m, ign, a = 'dia') {
    return `<div class="c-ds" data-rol="ds">${Array.from({ length: 14 }, (_, i) => { const d = Loja.somaDia(Loja.hoje(), i), h = Loja.horarioDe(d), n = h ? Loja.vagas(d, m, ign).length : 0; return `<button data-a="${a}" data-v="${d}" aria-pressed="${sel === d}" ${n ? '' : 'disabled'}><span>${i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : cap(SEMANA[Loja.data(d).getDay()].slice(0, 3))}</span><b class="n">${Loja.data(d).getDate()}</b><small>${n ? pl(n, 'vaga', 'vagas') : h ? 'Cheio' : 'Fechado'}</small></button>` }).join('')}</div>`;
  }
  const primeiroDia = (m, ign) => { for (let i = 0; i < 14; i++) { const d = Loja.somaDia(Loja.hoje(), i); if (Loja.vagas(d, m, ign).length) return d } return '' };
  function p2() {
    const o = orc(), v = Loja.vagas(R.dia, o.min), b = Loja.cfg.busca;
    return `<h2>Que dia fica bom?</h2>${tiraDias(R.dia, o.min)}
    <h2>${R.dia ? cap(diaTxt(R.dia)) : 'Horário'}</h2><p class="m s c-obs">Só aparecem horários livres para ${dur(o.min)} de serviço.</p>
    ${v.length ? blocoHoras(v, R.ini) : vazio('Não há mais horário nesse dia. Escolha outro acima.', 'calendar-x')}
    ${b.on ? `<div class="c-bus"><div class="row">${ic('truck')}<span class="gr"><b>Buscar e devolver em casa</b><span class="m s n">+ ${rs(b.taxa)}, ida e volta</span></span>${chave('busca', R.busca, 'Buscar e devolver em casa')}</div>${R.busca ? `<label class="cp">Endereço para buscar<input class="in" data-f="end" value="${esc(R.end)}" placeholder="Rua, número e bairro" autocomplete="street-address"></label>${fErro.end ? `<p class="er">${fErro.end}</p>` : ''}<p class="m s">A gente passa uns 30 minutos antes do horário.</p>` : ''}</div>` : ''}`;
  }
  const campo = (f, t, at, aj = '') => `<label class="cp">${t}<input class="in ${fErro[f] ? 'ruim' : ''}" data-f="${f}" value="${esc(R[f])}" ${at} ${fErro[f] ? 'aria-invalid="true"' : ''}>${fErro[f] ? `<span class="er">${fErro[f]}</span>` : aj ? `<span class="m s">${aj}</span>` : ''}</label>`;
  function p3() {
    return `<div class="c-res">${foto(Loja.servico(R.serv).foto)}<div><b>${esc(Loja.servico(R.serv).nome)}</b><span class="m">${cap(diaTxt(R.dia))}, às ${hr(R.ini)}</span></div><button class="lk" data-a="passo" data-v="2">Mudar</button></div>
    <h2>Seus dados</h2>${campo('nome', 'Nome', 'autocomplete="name"')}${campo('fone', 'WhatsApp', 'type="tel" inputmode="tel" autocomplete="tel" placeholder="(81) 90000-0000"', 'É por aqui que avisamos quando ficar pronto.')}
    <div class="du">${campo('modelo', 'Carro e cor', 'placeholder="Onix branco"')}${campo('placa', 'Placa (se souber)', 'maxlength="8" autocapitalize="characters" placeholder="ABC1D23"')}</div>
    <h2>Como vai pagar na retirada?</h2><div class="c-pg">${PAGAMENTOS.map(p => `<button data-a="pag" data-v="${p.id}" aria-pressed="${R.pag === p.id}">${ic(p.ico)}${p.nome}</button>`).join('')}</div><p class="m s c-obs">Nada é cobrado agora. Você pode remarcar ou cancelar de graça antes de a lavagem começar.</p>`;
  }
  const listaPreco = (itens, total) => `<dl class="pre">${itens.map(i => `<div><dt>${esc(i.nome)}</dt><dd class="n">${i.gratis ? 'Grátis' : rs(i.preco)}</dd></div>`).join('')}<div class="to"><dt>Total</dt><dd class="n">${rs(total)}</dd></div></dl>`;
  const itensDe = a => [{ nome: a.servNome, preco: a.preco, gratis: a.gratis }, ...a.extras, ...(a.taxa ? [{ nome: 'Buscar e devolver em casa', preco: a.taxa }] : [])];

  /* ---------- marcado e acompanhar ---------- */
  function feito() {
    const a = Loja.ag(V.id); if (!a) return inicio();
    return `<div class="c-rol pd c-ok" data-rol="ok"><span class="bola">${ic('check')}</span><h1>Horário marcado</h1><p class="gde">${cap(quando(a))}</p><p class="m">${esc(a.servNome)} para ${esc(carroDe(a))}. ${a.gratis ? 'Essa é por nossa conta.' : `${rs(a.total)} na retirada, ${a.pag === 'pix' ? 'no Pix' : a.pag === 'cartao' ? 'no cartão' : 'em dinheiro'}.`}</p>${foto(Loja.servico(a.serv).foto, a.servNome, 'gra')}<button class="bt g l" data-a="ver" data-id="${a.id}">Acompanhar</button><a class="bt l" target="_blank" rel="noopener" href="${zap(Loja.cfg.fone, `Oi! Marquei ${a.servNome.toLowerCase()} para ${quando(a)}. Carro: ${carroDe(a)}.`)}">${ic('message-circle')}Avisar no WhatsApp</a></div>${barra()}`;
  }
  function acomp() {
    const a = Loja.ag(V.id); if (!a) return inicio();
    const i = ETAPAS.indexOf(a.et), fim = ['entregue', 'cancelado', 'faltou'].includes(a.et), pr = a.et === 'pronto', h = Loja.horarioDe(Loja.hoje());
    const tx = [['Agendado', cap(quando(a))], ['Recebido', 'Carro no lava-jato'], ['Lavando', 'Água, espuma e limpeza'], ['Acabamento', 'Secagem e detalhes'], ['Pronto', 'Pode vir buscar']];
    return `<div class="c-rol" data-rol="ac"><div class="c-hero ${pr ? 'pr' : ''}">${foto(fotoEtapa(a), '')}<button class="bt k vt" data-a="ir" data-v="${fim ? 'lavagens' : 'inicio'}" aria-label="Voltar">${ic('chevron-left')}</button><small>Foto ilustrativa</small></div>
    <div class="c-folha ${pr ? 'pr' : ''}">${pr ? `<div class="c-pr"><span class="bola">${ic('check')}</span><h1>Seu carro está pronto</h1><p>Pode vir buscar${h ? ` até as ${hr(h.fe)}` : ''}</p><strong class="n">${a.gratis && !a.total ? 'Grátis' : rs(a.total)}</strong><p>${a.total ? pagNome(a.pag) + ' na retirada' : 'Lavagem da fidelidade'}</p>${a.caminho ? `<p class="cam">${ic('check')}Avisamos que você está a caminho</p>` : `<button class="bt l" data-a="caminho" data-id="${a.id}">Estou indo buscar</button>`}</div>`
      : `<h1 class="gt">${fim ? { entregue: 'Lavagem entregue', cancelado: 'Agendamento cancelado', faltou: 'Você não veio nesse dia' }[a.et] : titulo(a)}</h1><p class="gde">${fim ? cap(quando(a)) : esc(frase(a))}</p>`}
    ${a.aviso && a.et === 'agendado' ? `<p class="nota am">${ic('clock')}O carro antes do seu atrasou um pouco. Seu horário era ${hr(a.ini)}. Se preferir, remarque sem custo.</p>` : ''}
    ${fim ? '' : `<ol class="c-lin-t">${tx.map(([t, s], k) => `<li class="${k < i ? 'ok' : k === i ? 'ag' : ''}" ${k === i ? 'aria-current="step"' : ''}><i>${k < i || (pr && k === 4) ? ic('check') : ''}</i><b>${t}</b><span class="m">${k && k <= i && a.h[ETAPAS[k]] ? 'às ' + horaTs(a.h[ETAPAS[k]]) : s}</span></li>`).join('')}</ol>`}
    <h2>Resumo</h2>${listaPreco(itensDe(a), a.total)}<p class="m s c-obs">${esc(carroDe(a))}${a.placa ? `, placa ${esc(a.placa)}` : ''}. ${pagNome(a.pag)} na retirada.${a.busca ? ` Buscar em ${esc(a.busca.end)}.` : ''}</p>
    <div class="c-ac">${a.et === 'agendado' ? `<button class="bt" data-a="remarcar" data-id="${a.id}">${ic('calendar-days')}Remarcar</button><button class="bt d" data-a="cancelar" data-id="${a.id}">${ic('calendar-x')}Cancelar</button>` : ''}${fim ? `<button class="bt g l" data-a="repetir" data-id="${a.id}">${ic('repeat')}Marcar de novo</button>` : `<a class="bt" target="_blank" rel="noopener" href="${mapa()}">${ic('navigation')}Como chegar</a><a class="bt" target="_blank" rel="noopener" href="${zap(Loja.cfg.fone, `Oi! Sobre a lavagem do ${carroDe(a)}, ${quando(a)}:`)}">${ic('message-circle')}Falar no WhatsApp</a>`}</div>
    ${['recebido', 'lavando', 'acabamento'].includes(a.et) ? '<p class="m s c-obs">A lavagem já começou, por isso não dá mais para remarcar pelo app.</p>' : ''}</div></div>${barra()}`;
  }

  /* ---------- lavagens, fidelidade e conta ---------- */
  function lavagens() {
    const at = ativas(), ve = minhas().filter(a => !at.includes(a)).sort((a, b) => b.dia.localeCompare(a.dia) || b.ini - a.ini);
    return `<div class="c-rol pd" data-rol="l"><h1 class="gt">Suas lavagens</h1>${at.length ? at.map(cartaoAtivo).join('') : vazio('Nenhuma lavagem marcada.', 'calendar-days')}<button class="bt g l" data-a="novo">${ic('calendar-plus')}Agendar lavagem</button>
    <h2>Já feitas</h2>${ve.length ? `<ul class="c-hi">${ve.slice(0, V.tudo ? 99 : 6).map(a => `<li><button class="tx" data-a="ver" data-id="${a.id}"><b>${esc(a.servNome)}</b><span class="m n">${cap(diaTxt(a.dia))} · ${a.et === 'entregue' ? rs(a.total) : NOME_ETAPA[a.et]}</span></button><button class="bt" data-a="repetir" data-id="${a.id}">Repetir</button></li>`).join('')}</ul>${ve.length > 6 && !V.tudo ? '<button class="lk" data-a="tudo">Ver todas</button>' : ''}` : vazio('Suas lavagens prontas aparecem aqui.', 'car-front')}</div>${barra()}`;
  }
  function fidelidade() {
    const c = eu(), n = Loja.cfg.fidelidade, f = n - c.selos;
    return `<div class="c-rol pd" data-rol="f"><h1 class="gt">Fidelidade</h1><div class="c-fid"><p class="gde n">${c.selos} de ${n}</p><p>${f === 1 ? 'Na próxima lavagem você ganha uma completa grátis.' : `Mais ${f} lavagens e a próxima completa é grátis.`}</p><div class="c-sel" role="img" aria-label="${c.selos} selos de ${n}">${Array.from({ length: n }, (_, i) => `<i class="${i < c.selos ? 'on' : ''}">${i === n - 1 ? ic('gift') : ic('droplets')}</i>`).join('')}</div></div>
    ${c.gratis ? `<div class="c-pre">${foto('esponja')}<div><b>${pl(c.gratis, 'completa grátis', 'completas grátis')}</b><span class="m">Vale para o porte do seu carro.</span><button class="bt g" data-a="usar">Usar agora</button></div></div>` : ''}
    <h2>Como funciona</h2><ul class="c-reg"><li>${ic('check')}Cada lavagem entregue vale um selo, de qualquer tipo.</li><li>${ic('check')}O selo entra sozinho quando você retira o carro.</li><li>${ic('check')}Com ${n} selos, você ganha uma lavagem completa.</li></ul></div>${barra()}`;
  }
  function conta() {
    const c = eu();
    return `<div class="c-rol pd" data-rol="c"><h1 class="gt">Sua conta</h1><h2>Seus dados</h2><label class="cp">Nome<input class="in" data-f="cnome" value="${esc(c.nome)}" autocomplete="name"></label><label class="cp">WhatsApp<input class="in" data-f="cfone" value="${esc(c.fone)}" type="tel" inputmode="tel"></label><label class="cp">Endereço para buscar o carro<input class="in" data-f="cend" value="${esc(c.end)}" placeholder="Rua, número e bairro"></label>
    <h2>Seus carros</h2><ul class="c-hi">${c.carros.map(k => `<li>${foto(k.porte)}<span class="tx"><b>${esc(k.modelo)}</b><span class="m">${porteNome(k.porte)}${k.placa ? `, ${esc(k.placa)}` : ''}</span></span><button class="bt k x" data-a="tiraCarro" data-id="${k.id}" aria-label="Remover ${esc(k.modelo)}">${ic('trash-2')}</button></li>`).join('') || `<li>${vazio('Nenhum carro salvo ainda.')}</li>`}</ul><button class="bt l" data-a="maisCarro">${ic('plus')}Adicionar carro</button>
    <h2>${esc(Loja.cfg.nome)}</h2><button class="c-lin" data-a="loja">${ic('store')}<span><b>Endereço e horário</b><span class="m">${esc(Loja.cfg.end)}</span></span>${ic('chevron-right')}</button>${window.instalar ? `<button class="c-lin" data-a="instalar">${ic('download')}<span><b>Instalar no celular</b><span class="m">Fica com ícone na tela inicial</span></span>${ic('chevron-right')}</button>` : ''}${pe()}</div>${barra()}`;
  }

  const TELAS = { inicio, agendar, feito, acomp, lavagens, fidelidade, conta };
  function desenha(topoZero) { if (topoZero) limpaAviso(L); const t = $('.tela', L); troca(t, TELAS[V.t](), !topoZero); t.dataset.t = V.t }

  /* ---------- folhas ---------- */
  function fRemarcar(id) {
    const a = Loja.ag(id); V.rd = V.rd && Loja.vagas(V.rd, a.min, a.id).length ? V.rd : primeiroDia(a.min, a.id);
    const v = Loja.vagas(V.rd, a.min, a.id).filter(x => !(V.rd === a.dia && x.ini === a.ini));
    folha(L, 'Remarcar', `<p class="m">Agora está marcado para ${quando(a)}.</p>${tiraDias(V.rd, a.min, a.id, 'rdia')}${v.length ? blocoHoras(v, V.rh, 'rhora') : vazio('Sem horário livre nesse dia.')}`, `<button class="bt g l" data-a="rok" data-id="${id}" ${V.rh == null ? 'disabled' : ''}>${V.rh == null ? 'Escolha um horário' : `Mudar para ${diaTxt(V.rd)}, às ${hr(V.rh)}`}</button>`);
  }
  let nc = { modelo: '', placa: '', porte: 'hatch' };
  const fCarro = () => folha(L, 'Adicionar carro', `<div class="c-por">${PORTES.map(p => `<button data-a="ncp" data-v="${p.id}" aria-pressed="${nc.porte === p.id}">${foto(p.id, p.nome)}<b>${p.nome}</b></button>`).join('')}</div><label class="cp">Carro e cor<input class="in" data-f="ncm" value="${esc(nc.modelo)}" placeholder="Onix branco"></label><label class="cp">Placa (se souber)<input class="in" data-f="ncx" value="${esc(nc.placa)}" maxlength="8" placeholder="ABC1D23"></label>`, '<button class="bt g l" data-a="ncok">Salvar carro</button>');

  const revê = () => { const o = orc(); if (R.serv && !o.ok) R.serv = ''; if (R.dia && R.ini != null && !Loja.vagas(R.dia, o.min).some(v => v.ini === R.ini)) R.ini = null };
  const A = {
    ir: d => ir(d.v), fechar: () => fechaFolha(L),
    novo: d => comecar(d.id ? { serv: d.id } : {}),
    usar: () => { comecar({ serv: 'completa', gratis: true }) },
    repetir: d => { const a = Loja.ag(d.id), k = eu().carros.find(x => x.modelo === a.modelo); comecar({ serv: Loja.servico(a.serv).off ? '' : a.serv, extras: a.extras.map(x => x.id).filter(id => !Loja.extra(id).off), ...(k ? { carro: k.id, porte: k.porte, modelo: k.modelo, placa: k.placa } : { carro: 0, porte: a.porte, modelo: a.modelo, placa: a.placa }) }) },
    ver: d => ir('acomp', { id: +d.id }), tudo: () => { V.tudo = true; desenha() },
    passoVolta: () => { if (R.passo > 1) { R.passo--; desenha(true) } else ir('inicio') },
    passo: d => { if (+d.v <= R.passo) { R.passo = +d.v; desenha(true) } },
    carro: d => { const k = eu().carros.find(x => x.id === +d.id); R.carro = k ? k.id : 0; if (k) Object.assign(R, { porte: k.porte, modelo: k.modelo, placa: k.placa }); else Object.assign(R, { porte: '', modelo: '', placa: '' }); if (R.porte === 'moto') R.extras = []; if (k) revê(); desenha() },
    porte: d => { R.porte = d.v; if (d.v === 'moto') R.extras = []; revê(); desenha() },
    serv: d => { R.serv = d.v; if (d.v !== 'completa') R.gratis = false; revê(); desenha() },
    extra: d => { R.extras = R.extras.includes(d.v) ? R.extras.filter(x => x !== d.v) : [...R.extras, d.v]; revê(); desenha() },
    inclui: d => { const s = Loja.servico(d.v); folha(L, s.nome, `<p class="m">${esc(s.desc)}</p><div class="c-inc">${s.inclui.filter(([f]) => !(R.porte === 'moto' && f === 'aspiracao')).map(([f, t]) => `<figure>${foto(f, t)}<figcaption>${esc(t)}</figcaption></figure>`).join('')}</div><h3>Preço por tamanho</h3><dl class="pre">${PORTES.filter(p => s.preco[p.id] != null).map(p => `<div><dt>${p.nome} <span class="m">· ${dur(s.min[p.id])}</span></dt><dd class="n">${rs(s.preco[p.id])}</dd></div>`).join('')}</dl>`, `<button class="bt g l" data-a="escolhe" data-v="${s.id}">Escolher esta</button>`) },
    escolhe: d => { fechaFolha(L); A.serv(d) },
    resumo: () => { const o = orc(); if (o.ok) folha(L, 'Resumo', listaPreco(o.itens, o.total) + `<p class="m">Tempo de serviço: ${dur(o.min)}.${R.ini != null ? ` ${cap(diaTxt(R.dia))}, às ${hr(R.ini)}.` : ''} Pagamento só na retirada.</p>`) },
    p2: () => { if (!R.porte) return aviso(L, 'Escolha o tamanho do carro primeiro.'); if (!orc().ok) return aviso(L, 'Escolha uma lavagem para ver os horários.'); const m = orc().min; if (!R.dia || !Loja.vagas(R.dia, m).length) R.dia = primeiroDia(m); R.passo = 2; desenha(true) },
    dia: d => { R.dia = d.v; revê(); desenha() }, hora: d => { R.ini = +d.v; desenha() },
    busca: () => { R.busca = !R.busca; fErro = {}; desenha() },
    p3: () => { if (R.ini == null) return aviso(L, 'Escolha um horário para continuar.'); if (R.busca && R.end.trim().length < 6) { fErro = { end: 'Escreva a rua e o número para a gente achar.' }; desenha(); $('[data-f=end]', L).focus(); return } fErro = {}; R.passo = 3; desenha(true) },
    pag: d => { R.pag = d.v; desenha() },
    confirmar: () => {
      fErro = {}; if (R.nome.trim().length < 2) fErro.nome = 'Escreva seu nome.'; if (Loja.soNum(R.fone).length < 10) fErro.fone = 'Escreva o número com DDD.'; if (R.modelo.trim().length < 2) fErro.modelo = 'Diga qual é o carro.';
      if (Object.keys(fErro).length) { desenha(); const p = $('.ruim', L); if (p) { p.focus(); p.scrollIntoView({ block: 'center' }) } return }
      const r = Loja.fazer(() => Loja.agendar({ ...R, cli: eu().id, nome: R.nome.trim(), modelo: R.modelo.trim(), placa: R.placa.trim().toUpperCase(), doCliente: true }));
      if (r.erro) { aviso(L, r.erro); R.ini = null; R.passo = 2; desenha(true); return } ir('feito', { id: r.r.id });
    },
    remarcar: d => { V.rd = ''; V.rh = null; fRemarcar(+d.id); L._rem = +d.id }, rdia: d => { V.rd = d.v; V.rh = null; fRemarcar(L._rem) }, rhora: d => { V.rh = +d.v; fRemarcar(L._rem) },
    rok: d => { const r = muda(L, () => Loja.remarcar(+d.id, V.rd, V.rh), a => 'Remarcado para ' + quando(a) + '.'); if (r) fechaFolha(L); else { V.rh = null; fRemarcar(+d.id) } },
    cancelar: d => { const a = Loja.ag(d.id); folha(L, 'Cancelar a lavagem?', `<p>${esc(a.servNome)}, ${quando(a)}. Não tem custo e o horário volta a ficar livre.</p>`, `<button class="bt l" data-a="remarcar" data-id="${a.id}">Prefiro remarcar</button><button class="bt l d" data-a="cok" data-id="${a.id}">Cancelar</button>`) },
    cok: d => { fechaFolha(L); muda(L, () => Loja.cancelar(+d.id), 'Lavagem cancelada.') },
    caminho: d => muda(L, () => { Loja.ag(d.id).caminho = +Loja.agora() }, 'Pronto, o lava-jato já sabe que você está indo.'),
    loja: () => { const H = Loja.cfg.horario; folha(L, Loja.cfg.nome, `<p>${ic('map-pin')} ${esc(Loja.cfg.end)}</p><dl class="pre">${[1, 2, 3, 4, 5, 6, 0].map(i => `<div><dt>${cap(SEMANA[i])}</dt><dd class="n">${H[i].on ? hr(H[i].ab) + ' às ' + hr(H[i].fe) : 'Fechado'}</dd></div>`).join('')}</dl>`, `<a class="bt l" target="_blank" rel="noopener" href="${mapa()}">${ic('navigation')}Como chegar</a><a class="bt l" target="_blank" rel="noopener" href="${zap(Loja.cfg.fone, 'Oi! Queria tirar uma dúvida.')}">${ic('message-circle')}WhatsApp</a>`) },
    tiraCarro: d => muda(L, () => { const c = eu(); c.carros = c.carros.filter(k => k.id !== +d.id) }, 'Carro removido.'),
    maisCarro: () => { nc = { modelo: '', placa: '', porte: 'hatch' }; fCarro() }, ncp: d => { nc.porte = d.v; fCarro() },
    ncok: () => { if (nc.modelo.trim().length < 2) { aviso(L, 'Escreva qual é o carro.'); $('[data-f=ncm]', L).focus(); return } fechaFolha(L); muda(L, () => { const c = eu(); c.carros.push({ id: Math.max(0, ...c.carros.map(k => k.id)) + 1, modelo: nc.modelo.trim(), placa: nc.placa.trim().toUpperCase(), porte: nc.porte }) }, 'Carro salvo.') },
    instalar: () => { window.instalar && window.instalar.prompt() }
  };
  const salvaConta = (k, i, t) => { if (k === 'fone') i.value = fmtFone(i.value); if (t !== 'change') return; const v = i.value.trim(); if (k === 'nome' && v.length < 2) { i.value = eu().nome; return aviso(L, 'O nome não pode ficar vazio.') } if (eu()[k] !== v) muda(L, () => { eu()[k] = v }, 'Dados salvos.') };
  const F = {
    '*': (i, t) => { const k = i.dataset.f; if (k === 'fone') i.value = fmtFone(i.value); if (k === 'placa') i.value = i.value.toUpperCase(); if (R) R[k] = i.value; if (fErro[k] && t === 'change') { delete fErro[k]; } },
    cnome: (i, t) => salvaConta('nome', i, t), cfone: (i, t) => salvaConta('fone', i, t), cend: (i, t) => salvaConta('end', i, t),
    ncm: i => nc.modelo = i.value, ncx: i => { i.value = i.value.toUpperCase(); nc.placa = i.value }
  };
  return {
    montar(l) { L = l; escuta(L, A, F); desenha(true) },
    atualizar() { if (!L || L.hidden) return; const f = document.activeElement; if (f && L.contains(f) && f.matches('input') && V.t === 'agendar') return; desenha() },
    aoMudar() { if (L && !L.hidden) desenha() }
  };
})();
