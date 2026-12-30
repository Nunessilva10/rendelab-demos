'use strict';
/* Painel do dono: Hoje (fila e boxes), Agenda, Clientes, Resumo e Ajustes. */
const Painel = (() => {
  let L, V = { t: 'hoje', dia: '', filtro: 'todos', busca: '', per: 7, tabela: false, feitos: false, box: 0, aj: 'negocio', hv: 'fila' }, N = null;
  const TIT = { hoje: 'Hoje', agenda: 'Agenda', clientes: 'Clientes', resumo: 'Resumo', ajustes: 'Ajustes' };
  const BOTAO = { agendado: 'Chegou', recebido: 'Começar lavagem', lavando: 'Ir para acabamento', acabamento: 'Marcar pronto', pronto: 'Entregar' };
  const DISSE = { recebido: 'chegou', lavando: 'está na lavagem', acabamento: 'foi para o acabamento', pronto: 'está pronto', entregue: 'foi entregue' };
  const boxes = () => Array.from({ length: Loja.cfg.boxes }, (_, i) => i + 1);
  const curto = a => a.servNome.toLowerCase().replace(/^lavagem /, '');
  const quem = a => a.nome ? primeiro(a.nome) : 'Sem cadastro';
  const diasSem = c => { const v = Loja.visitas(c)[0]; return v ? Loja.difDias(v.dia, Loja.hoje()) : null };
  const sumido = c => { const d = diasSem(c); return d != null && d > 30 && !Loja.e.ags.some(a => a.cli === c.id && a.et === 'agendado' && a.dia >= Loja.hoje()) };
  const atrasados = () => Loja.doDia(Loja.hoje()).filter(a => Loja.passou(a) > 0);

  /* ---------- moldura ---------- */
  function menu() {
    const at = Loja.doDia(Loja.hoje()).filter(a => a.et === 'pronto' || Loja.naoChegou(a)).length + atrasados().length;
    const b = (t, i) => `<button data-a="ir" data-v="${t}" ${V.t === t ? 'aria-current="page"' : ''}>${ic(i)}<span>${TIT[t]}</span>${t === 'hoje' && at ? `<em aria-label="${at} pedem atenção">${at}</em>` : ''}</button>`;
    return `<nav class="d-nav" aria-label="Menu do painel"><span class="d-logo">${ic('droplets')}</span>${b('hoje', 'list-checks')}${b('agenda', 'calendar-days')}${b('clientes', 'users')}${b('resumo', 'chart-column')}<i class="sp"></i>${b('ajustes', 'settings')}</nav>`;
  }
  function contexto() {
    if (V.t === 'hoje') { const l = Loja.doDia(Loja.hoje()), f = [[l.filter(Loja.noBox).length, 'no box', 'no box'], [l.filter(a => a.et === 'pronto').length, 'pronto', 'prontos'], [l.filter(a => a.et === 'agendado').length, 'a chegar', 'a chegar']].filter(x => x[0]).map(x => pl(...x)); return f.length ? f.join(', ') : 'Nenhum carro agora' }
    if (V.t === 'agenda') { const n = Loja.doDia(V.dia).length; return `${cap(diaTxt(V.dia))}: ${n ? pl(n, 'lavagem', 'lavagens') : 'nada marcado'}` }
    if (V.t === 'clientes') { const n = Loja.e.clientes.filter(sumido).length; return `${pl(Loja.e.clientes.length, 'cliente', 'clientes')}${n ? `, ${n} sem vir há mais de 30 dias` : ''}` }
    if (V.t === 'resumo') return `Últimos ${V.per} dias, só o que foi entregue`;
    return 'O que muda aqui já aparece para o cliente';
  }
  const topo = () => `<header class="d-top"><div class="gr"><h1>${TIT[V.t]}${V.t === 'hoje' ? `<span class="m">, ${SEMANA[Loja.agora().getDay()]} ${dm(Loja.hoje())}</span>` : ''}</h1><p class="m s">${contexto()}</p></div>${V.t === 'hoje' || V.t === 'agenda' ? `<button class="bt p" data-a="encaixe">${ic('plus')}Encaixe</button>` : ''}</header>`;
  const pe = () => `<footer class="d-pe"><span>Demonstração com dados fictícios, só neste aparelho.</span>${assinatura()}</footer>`;

  /* ---------- hoje: a fila ---------- */
  function tempo(a) {
    const m = Loja.min(), p = Loja.passou(a);
    if (a.et === 'agendado') { if (a.dia !== Loja.hoje()) return cap(quando(a)); const f = a.ini - m; return f > 0 ? `Às ${hr(a.ini)}, em ${dur(f)}` : f > -10 ? `Às ${hr(a.ini)}, agora` : `Era às ${hr(a.ini)}, ${dur(-f)} atrás` }
    if (a.et === 'pronto') return a.caminho ? 'Cliente a caminho' : a.avisado ? `Avisado às ${horaTs(a.avisado)}` : `Pronto há ${dur(Math.max(1, m - Loja.minDe(a.h.pronto)))}`;
    if (a.et === 'entregue') return `Entregue às ${horaTs(a.h.entregue)}`;
    return p ? `Passou ${dur(p)} do previsto` : `${NOME_ETAPA[a.et]}, até ${hr(a.ini + a.min)}`;
  }
  function cartao(a) {
    const p = Loja.passou(a), nc = Loja.naoChegou(a), an = Loja.noBox(a) ? Math.min(100, Math.max(4, (Loja.min() - a.ini) / a.min * 100)) : 0, pr = a.et === 'pronto';
    const acao = a.et === 'entregue' ? '' : pr && !a.avisado && a.fone ? `<a class="bt g" data-a="avisou" data-id="${a.id}" target="_blank" rel="noopener" href="${zap(a.fone, msg('pronto', a))}">${ic('message-circle')}Avisar cliente</a>` : `<button class="bt ${a.et === 'agendado' && !nc && a.ini - Loja.min() > 30 ? '' : 'g'}" data-a="avanca" data-id="${a.id}">${BOTAO[a.et]}</button>`;
    return `<article class="d-fc ${p ? 'at' : nc ? 'nc' : pr ? 'pr' : ''}"><button class="ab" data-a="ficha" data-id="${a.id}">${foto(a.porte, porteNome(a.porte))}<span class="tx"><b class="el">${esc(carroDe(a))}${a.novo ? '<em class="tg f">Novo</em>' : ''}</b><span class="m s el">${esc(quem(a))}, ${esc(curto(a))}</span></span></button>
    <div class="te"><span class="s ${p ? 'r' : nc ? 'a' : pr ? 'v' : 'm'}"><b class="s">Box ${a.box}.</b> ${tempo(a)}</span>${an ? `<span class="pg"><i style="width:${an}%"></i></span>` : ''}</div><div class="ac">${acao}</div></article>`;
  }
  function alertas() {
    return atrasados().map(a => {
      const p = Loja.proximoNoBox(a), imp = p && Loja.fimPrevisto(a) + 5 > p.ini - 10, outro = p ? boxes().find(b => b !== p.box && Loja.livre(b, p.dia, p.ini, p.min, p.id)) : 0;
      return `<div class="d-al" role="status">${ic('triangle-alert')}<div class="gr"><b>${esc(carroDe(a))} passou ${dur(Loja.passou(a))} do previsto no box ${a.box}</b><p>${imp ? `O próximo é ${esc(quem(p))}, às ${hr(p.ini)}.${p.aviso ? ` Já avisado, deve começar às ${hr(p.aviso.ini)}.` : ''}` : 'Ninguém está esperando esse box agora.'}</p></div>${imp && !p.aviso ? `<div class="ac"><button class="bt" data-a="atraso" data-id="${p.id}">Avisar ${esc(quem(p))}</button>${outro ? `<button class="bt" data-a="trocaBox" data-id="${p.id}" data-v="${outro}">Passar para o box ${outro}</button>` : ''}</div>` : ''}</div>`;
    }).join('');
  }
  function fila() {
    const l = Loja.doDia(Loja.hoje()), g = (t, x) => x.length ? `<section><h2>${t}<span class="n">${x.length}</span></h2>${x.map(cartao).join('')}</section>` : '';
    const pr = l.filter(a => a.et === 'pronto'), nb = l.filter(Loja.noBox).sort((a, b) => a.ini + a.min - b.ini - b.min), ag = l.filter(a => a.et === 'agendado'), en = l.filter(a => a.et === 'entregue').sort((a, b) => b.h.entregue - a.h.entregue);
    return `${alertas()}${g('Prontos para entregar', pr)}${g('No box agora', nb)}${g('Para chegar', ag)}${!pr.length && !nb.length && !ag.length ? vazio('Nenhum carro na fila. Use Encaixe para quem chegar sem marcar.', 'car-front') : ''}
    ${en.length ? `<section><button class="d-mais" data-a="feitos" aria-expanded="${V.feitos}">${ic('chevron-down')}Entregues hoje<span class="n">${en.length}, ${rs(en.reduce((s, a) => s + a.total, 0))}</span></button>${V.feitos ? en.map(cartao).join('') : ''}</section>` : ''}`;
  }
  const hoje = () => `<div class="d-sg"><div class="sg"><button data-a="hv" data-v="fila" aria-pressed="${V.hv === 'fila'}">Fila</button><button data-a="hv" data-v="boxes" aria-pressed="${V.hv === 'boxes'}">Boxes</button></div></div><div class="d-hoje" data-v="${V.hv}"><div class="d-fila" data-rol="fila">${fila()}${pe()}</div><aside class="d-lado"><header><h2>Boxes de hoje</h2></header><div class="d-gr" data-rol="lado">${grade(Loja.hoje(), 1.15)}</div></aside></div>`;

  /* ---------- grade de horários por box ---------- */
  function grade(dia, px) {
    const h = Loja.horarioDe(dia) || { ...Loja.cfg.horario[Loja.data(dia).getDay()], x: 1 }, l = Loja.doDia(dia);
    if (h.x && !l.length) return vazio(Loja.e.fechados[dia] ? 'Você fechou este dia. Ninguém consegue marcar.' : 'O lava-jato não abre neste dia.', 'calendar-x');
    const ab = Math.min(h.on ? h.ab : 480, ...l.map(a => a.ini)), fe = Math.max(h.on ? h.fe : 1080, ...l.map(a => a.ini + a.min)), y = m => ((m - ab) * px).toFixed(0), hj = dia === Loja.hoje(), m = Loja.min(), hs = [];
    for (let t = Loja.teto(ab, 60); t <= fe; t += 60) hs.push(t);
    const passado = dia < Loja.hoje();
    return `<div class="g" style="--bx:${Loja.cfg.boxes}"><div class="g-c"><span></span>${boxes().map(b => `<b>Box ${b}</b>`).join('')}</div><div class="g-b" style="height:${y(fe)}px">${hs.map(t => `<i class="ln" style="top:${y(t)}px"><span class="n">${hr(t)}</span></i>`).join('')}
    ${boxes().map((b, k) => { const bl = l.filter(a => a.box === b); let v = ''; if (!passado && !h.x) for (let t = ab; t < fe; t += 30) if ((!hj || t >= Loja.piso(m, 30)) && !bl.some(a => a.ini < t + 30 && t < a.ini + a.min)) v += `<button class="vg" style="top:${y(t)}px;height:${30 * px}px" data-a="encaixe" data-dia="${dia}" data-ini="${t}" data-box="${b}" aria-label="Encaixar às ${hr(t)} no box ${b}">${ic('plus')}</button>`; return `<div class="g-x" style="--k:${k}">${v}${bl.map(a => { const al = Math.max(a.min, Loja.passou(a) ? m - a.ini : 0) * px - 3; return `<button class="bl ${a.et} ${Loja.passou(a) ? 'at' : Loja.naoChegou(a) ? 'nc' : ''}" style="top:${y(a.ini)}px;height:${al.toFixed(0)}px" data-a="ficha" data-id="${a.id}"><b class="el">${esc(carroDe(a))}</b>${al > 34 ? `<span class="el n">${hr(a.ini)}${a.nome ? ' ' + esc(primeiro(a.nome)) : ''}</span>` : ''}${al > 62 ? `<span class="el">${esc(a.servNome)}</span>` : ''}</button>` }).join('')}</div>` }).join('')}
    ${hj && m > ab && m < fe ? `<div class="ag" style="top:${y(m)}px"><span class="n">${hr(m)}</span></div>` : ''}</div></div>`;
  }
  function agenda() {
    const l = Loja.doDia(V.dia), fech = Loja.e.fechados[V.dia], abreN = Loja.cfg.horario[Loja.data(V.dia).getDay()].on, fut = V.dia >= Loja.hoje(), ini = Loja.somaDia(V.dia, -((Loja.data(V.dia).getDay() + 6) % 7));
    return `<div class="d-ag"><div class="d-sem"><button class="bt k" data-a="semana" data-v="-7" aria-label="Semana anterior">${ic('chevron-left')}</button><div>${Array.from({ length: 7 }, (_, i) => { const d = Loja.somaDia(ini, i), n = Loja.doDia(d).length, h = Loja.horarioDe(d); return `<button data-a="vdia" data-v="${d}" aria-pressed="${d === V.dia}" class="${d === Loja.hoje() ? 'hj' : ''}"><span>${cap(SEMANA[Loja.data(d).getDay()].slice(0, 3))}</span><b class="n">${Loja.data(d).getDate()}</b><small>${h || n ? n || 'livre' : 'fech.'}</small></button>` }).join('')}</div><button class="bt k" data-a="semana" data-v="7" aria-label="Próxima semana">${ic('chevron-right')}</button></div>
    <div class="d-agb"><h2 class="gr">${cap(SEMANA[Loja.data(V.dia).getDay()])}, ${dm(V.dia)}</h2>${V.dia !== Loja.hoje() ? '<button class="bt" data-a="vhoje">Voltar para hoje</button>' : ''}${fut && abreN ? fech ? `<button class="bt" data-a="abreDia">${ic('calendar-plus')}Abrir este dia</button>` : `<button class="bt" data-a="fechaDia">${ic('calendar-x')}Fechar este dia</button>` : ''}</div>
    ${fech && l.length ? `<div class="d-al am">${ic('calendar-x')}<div class="gr"><b>Dia fechado, com ${pl(l.length, 'horário marcado', 'horários marcados')}</b><p>Remarque ou cancele cada um: ${l.map(a => `<button class="lk" data-a="ficha" data-id="${a.id}">${esc(quem(a))}, ${hr(a.ini)}</button>`).join(' · ')}</p></div></div>` : ''}
    <div class="d-gr" data-rol="ag">${grade(V.dia, 1.35)}${pe()}</div></div>`;
  }

  /* ---------- clientes ---------- */
  function listaCli() {
    const q = V.busca.toLowerCase(), n = Loja.cfg.fidelidade;
    let l = Loja.e.clientes.map(c => ({ c, d: diasSem(c) })).filter(({ c }) => (V.filtro === 'sumidos' ? sumido(c) : V.filtro === 'premio' ? c.gratis || n - c.selos <= 2 : true) && (!q || (c.nome + ' ' + c.fone + ' ' + Loja.soNum(c.fone) + ' ' + c.carros.map(k => k.modelo + ' ' + k.placa).join(' ')).toLowerCase().includes(q)));
    l = V.filtro === 'sumidos' ? l.sort((a, b) => b.d - a.d) : l.sort((a, b) => a.c.nome.localeCompare(b.c.nome));
    if (!l.length) return vazio(q ? 'Ninguém com esse nome, telefone, carro ou placa.' : V.filtro === 'sumidos' ? 'Ninguém sumiu. Todos vieram nos últimos 30 dias.' : 'Ninguém perto do prêmio agora.', 'users');
    return `<ul class="d-cl">${l.map(({ c, d }) => { const k = c.carros[0], s = sumido(c); return `<li><button class="ab" data-a="cli" data-id="${c.id}"><span class="av">${esc(c.nome.split(' ').map(x => x[0]).slice(0, 2).join(''))}</span><span class="tx"><b class="el">${esc(c.nome)}</b><span class="m s el">${k ? esc(k.modelo) : 'Sem carro salvo'}</span></span></button><span class="s ${s ? 'a' : 'm'} dd">${d == null ? 'Ainda não veio' : d === 0 ? 'Veio hoje' : `Veio há ${pl(d, 'dia', 'dias')}`}</span><span class="tg n">${c.gratis ? ic('gift') + 'Tem grátis' : `${c.selos} de ${n} selos`}</span>${c.fone ? `<button class="bt" data-a="chama" data-id="${c.id}">${ic('message-circle')}<span>Chamar</span></button>` : ''}</li>` }).join('')}</ul>`;
  }
  const clientes = () => `<div class="d-pg" data-rol="cl"><div class="d-fil"><div class="sg">${[['todos', 'Todos'], ['sumidos', 'Sumidos'], ['premio', 'Perto do prêmio']].map(([v, t]) => `<button data-a="filtro" data-v="${v}" aria-pressed="${V.filtro === v}">${t}</button>`).join('')}</div><label class="bu">${ic('search')}<input class="in" data-f="busca" value="${esc(V.busca)}" placeholder="Nome, telefone, carro ou placa" aria-label="Buscar cliente"></label></div>${V.filtro === 'sumidos' ? '<p class="m s d-dica">Não aparecem aqui há mais de 30 dias e não têm horário marcado.</p>' : ''}<div id="dcl">${listaCli()}</div>${pe()}</div>`;

  /* ---------- resumo ---------- */
  function resumo() {
    const r = Loja.resumo(V.per), v = (a, b, f = x => x, inv) => { if (!b) return '<span class="m s">sem comparação</span>'; const p = Math.round((a - b) / b * 100); return `<span class="s ${p === 0 ? 'm' : (p > 0) !== !!inv ? 'v' : 'r'}">${p === 0 ? 'igual' : Math.abs(p) + '% ' + (p > 0 ? 'a mais' : 'a menos')}</span>` };
    const mx = Math.max(...r.dias.map(d => d.val), 1), passo = [50, 100, 200, 250, 500, 1000, 2000].find(x => mx / x <= 4) || 5000, tp = Math.ceil(mx / passo) * passo, ms = Math.max(...r.serv.map(s => s.v), 1), tot = r.at.val || 1;
    const mh = Math.max(...Object.values(r.horas), 1), hh = Object.keys(r.horas).map(Number).sort((a, b) => a - b);
    return `<div class="d-pg" data-rol="re"><div class="d-fil"><div class="sg">${[7, 30].map(n => `<button data-a="per" data-v="${n}" aria-pressed="${V.per === n}">${n} dias</button>`).join('')}</div><span class="m s">comparado com os ${V.per} dias anteriores, até esta hora</span></div>
    <div class="kp">${[['Faturamento', rs(Math.round(r.at.val)), v(r.at.val, r.an.val)], ['Lavagens', r.at.lav, v(r.at.lav, r.an.lav)], ['Valor médio', rs(Math.round(r.at.tic)), v(r.at.tic, r.an.tic)], ['Não vieram', r.at.fal, `<span class="m s">antes: ${r.an.fal}</span>`]].map(([t, n, c]) => `<div><span class="m s">${t}</span><strong class="n">${n}</strong>${c}</div>`).join('')}</div>
    <section class="cx"><div class="row"><h2 class="gr">Faturamento por dia</h2><button class="bt" data-a="tabela" aria-pressed="${V.tabela}">${ic(V.tabela ? 'chart-column' : 'table-2')}${V.tabela ? 'Ver gráfico' : 'Ver tabela'}</button></div>
    ${V.tabela ? `<table class="tb"><thead><tr><th>Dia</th><th>Lavagens</th><th>Faturamento</th></tr></thead><tbody>${[...r.dias].reverse().map(d => `<tr><td>${cap(diaTxt(d.dia))}</td><td class="n">${d.lav}</td><td class="n">${rs(d.val)}</td></tr>`).join('')}</tbody></table>`
      : `<div class="gf"><div class="ey">${[tp, tp / 2, 0].map(x => `<span class="n">${rs(x)}</span>`).join('')}</div><div class="bs ${V.per > 7 ? 'mes' : ''}">${r.dias.map((d, i) => `<button data-a="dica" data-v="${d.dia}" data-t="${esc(cap(diaTxt(d.dia)))}: ${rs(d.val)}, ${pl(d.lav, 'lavagem', 'lavagens')}" aria-label="${esc(cap(diaTxt(d.dia)))}: ${rs(d.val)}, ${pl(d.lav, 'lavagem', 'lavagens')}"><i style="height:${(d.val / tp * 100).toFixed(1)}%"></i><span class="n">${V.per === 7 ? (d.dia === Loja.hoje() ? 'Hoje' : cap(SEMANA[Loja.data(d.dia).getDay()].slice(0, 3))) : i % 7 === 1 ? dm(d.dia) : ''}</span></button>`).join('')}</div></div>`}</section>
    <div class="cc"><section class="cx"><h2>O que mais vende</h2>${r.serv.map(s => `<div class="hb"><span class="el">${esc(s.nome)}</span><span class="tr"><i style="width:${s.v / ms * 100}%"></i></span><span class="n">${rs(s.v)}</span></div>`).join('') || vazio('Nada entregue no período.')}</section>
    <section class="cx"><h2>Como pagam</h2>${r.pag.map(s => `<div class="hb"><span class="el">${pagNome(s.k)}</span><span class="tr"><i style="width:${s.v / tot * 100}%"></i></span><span class="n">${Math.round(s.v / tot * 100)}%</span></div>`).join('') || vazio('Nada entregue no período.')}</section>
    <section class="cx to"><h2>Horários mais cheios</h2><div class="hz">${hh.map(h => `<div><i style="height:${Math.max(4, r.horas[h] / mh * 100)}%"></i><span class="n">${h / 60}h</span><b class="n">${r.horas[h]}</b></div>`).join('')}</div><p class="m s">Quantas lavagens começaram em cada hora.</p></section></div>${pe()}</div>`;
  }

  /* ---------- ajustes ---------- */
  const CORES = ['#1f5fbf', '#0e7c86', '#b3261e', '#d9480f', '#6b3fa0', '#1d2733'];
  const hSel = (f, v, d) => `<select class="in" data-f="${f}" ${d} aria-label="Horário">${Array.from({ length: 33 }, (_, i) => 360 + i * 30).map(m => `<option value="${m}" ${m === v ? 'selected' : ''}>${hr(m)}</option>`).join('')}</select>`;
  const AJ = {
    negocio: ['Negócio', 'store', () => { const c = Loja.cfg; return `<label class="cp">Nome do lava-jato<input class="in" data-f="g_nome" value="${esc(c.nome)}"></label><label class="cp">WhatsApp<input class="in" data-f="g_fone" value="${esc(c.fone)}" type="tel" inputmode="tel"></label><label class="cp">Endereço<input class="in" data-f="g_end" value="${esc(c.end)}"></label><h3>Cor do app</h3><div class="crs">${CORES.map(k => `<button data-a="cor" data-v="${k}" style="--c:${k}" aria-pressed="${c.cor === k}" aria-label="Cor ${k}">${ic('check')}</button>`).join('')}<label class="out">${ic('palette')}Outra<input type="color" data-f="cor" value="${c.cor}"></label></div><h3>Aparência</h3><div class="sg">${[['', 'Igual ao aparelho'], ['light', 'Claro'], ['dark', 'Escuro']].map(([v, t]) => `<button data-a="tema" data-v="${v}" aria-pressed="${(c.tema || '') === v}">${t}</button>`).join('')}</div>` }],
    horario: ['Horário e boxes', 'clock', () => `<div class="ln2"><span class="gr"><b>Quantos boxes</b><span class="m s">Quantos carros dá para lavar ao mesmo tempo</span></span><div class="qt"><button class="bt k" data-a="boxes" data-v="-1" aria-label="Menos um box">${ic('minus')}</button><b class="n">${Loja.cfg.boxes}</b><button class="bt k" data-a="boxes" data-v="1" aria-label="Mais um box">${ic('plus')}</button></div></div><h3>Dias e horários</h3>${[1, 2, 3, 4, 5, 6, 0].map(i => { const h = Loja.cfg.horario[i]; return `<div class="ln2 hd">${chave('diaOn', h.on, SEMANA[i], `data-v="${i}"`)}<span class="gr">${cap(SEMANA[i])}</span>${h.on ? `${hSel('h_ab', h.ab, `data-v="${i}"`)}<span class="m">às</span>${hSel('h_fe', h.fe, `data-v="${i}"`)}` : '<span class="m">Fechado</span>'}</div>` }).join('')}<p class="m s">Para fechar só um dia, use a Agenda.</p>`],
    servicos: ['Serviços e preços', 'tag', () => `<p class="m s">Mudar um preço não altera o que já foi agendado.</p>${Loja.e.servicos.map(s => `<div class="sv">${foto(s.foto)}<div class="gr"><div class="row"><input class="in nm" data-f="s_nome" data-id="${s.id}" value="${esc(s.nome)}" aria-label="Nome do serviço">${chave('servOn', !s.off, 'Mostrar ' + s.nome, `data-id="${s.id}"`)}</div>${s.off ? '<p class="m s">Escondido do cliente.</p>' : `<div class="pp"><span></span>${PORTES.map(p => `<b class="s">${p.nome.replace(' ou picape', '')}</b>`).join('')}<span class="s m">Preço, R$</span>${PORTES.map(p => `<input class="in n" inputmode="decimal" data-f="s_preco" data-id="${s.id}" data-v="${p.id}" value="${s.preco[p.id] ?? ''}" placeholder="não faz" aria-label="Preço ${esc(s.nome)} ${p.nome}">`).join('')}<span class="s m">Minutos</span>${PORTES.map(p => `<input class="in n" inputmode="numeric" data-f="s_min" data-id="${s.id}" data-v="${p.id}" value="${s.min[p.id] ?? ''}" placeholder="0" aria-label="Minutos ${esc(s.nome)} ${p.nome}">`).join('')}</div>`}</div></div>`).join('')}`],
    extras: ['Extras e entrega', 'plus', () => `${Loja.e.extras.map(x => `<div class="ln2 ex">${foto(x.foto)}<span class="gr"><b>${esc(x.nome)}</b></span><label class="mi">R$<input class="in n" inputmode="decimal" data-f="x_preco" data-id="${x.id}" value="${x.preco}" aria-label="Preço ${esc(x.nome)}"></label><label class="mi"><input class="in n" inputmode="numeric" data-f="x_min" data-id="${x.id}" value="${x.min}" aria-label="Minutos ${esc(x.nome)}">min</label>${chave('exOn', !x.off, 'Mostrar ' + x.nome, `data-id="${x.id}"`)}</div>`).join('')}<h3>Buscar e devolver em casa</h3><div class="ln2">${ic('truck')}<span class="gr">Oferecer para o cliente</span><label class="mi">R$<input class="in n" inputmode="decimal" data-f="taxa" value="${Loja.cfg.busca.taxa}" aria-label="Taxa de busca"></label>${chave('buscaOn', Loja.cfg.busca.on, 'Buscar e devolver')}</div><h3>Fidelidade</h3><div class="ln2"><span class="gr"><b>Selos para ganhar uma completa</b><span class="m s">O selo entra sozinho na entrega</span></span><div class="qt"><button class="bt k" data-a="fid" data-v="-1" aria-label="Menos um selo">${ic('minus')}</button><b class="n">${Loja.cfg.fidelidade}</b><button class="bt k" data-a="fid" data-v="1" aria-label="Mais um selo">${ic('plus')}</button></div></div>`],
    mensagens: ['Mensagens', 'message-circle', () => `<p class="m s">São os textos prontos do WhatsApp. O que está entre chaves é trocado sozinho pelo nome, carro e horário.</p>${[['pronto', 'Carro pronto'], ['atraso', 'Aviso de atraso'], ['saudade', 'Cliente sumido']].map(([k, t]) => `<label class="cp">${t}<textarea class="in" rows="4" data-f="m_${k}">${esc(Loja.cfg.msg[k])}</textarea></label>`).join('')}`],
    demo: ['Demonstração', 'rotate-ccw', () => `<p>Este app é uma demonstração. Clientes, carros e valores são inventados e ficam só neste aparelho.</p><h3>Mostrar com a cara de outro negócio</h3><p class="m s">O link abre o app já com o nome e a cor de agora.</p><button class="bt" data-a="link">${ic('copy')}Copiar link personalizado</button><h3>Começar de novo</h3><p class="m s">Volta tudo ao exemplo inicial, inclusive nome, cor e preços.</p><button class="bt d" data-a="zerar">${ic('rotate-ccw')}Recomeçar demonstração</button>`]
  };
  const ajustes = () => `<div class="d-aj" data-ab="${V.ajA ? 1 : 0}"><aside data-rol="am">${Object.entries(AJ).map(([k, [t, i]]) => `<button data-a="aj" data-v="${k}" aria-current="${V.aj === k}">${ic(i)}<span class="gr">${t}</span>${ic('chevron-right', 'se')}</button>`).join('')}${pe()}</aside><div class="d-pg" data-rol="aj${V.aj}"><button class="bt x vo" data-a="ajV">${ic('chevron-left')}Ajustes</button><h2>${AJ[V.aj][0]}</h2>${AJ[V.aj][2]()}</div></div>`;

  const TELAS = { hoje, agenda, clientes, resumo, ajustes };
  function desenha(zero) {
    if (zero) limpaAviso(L);
    if (!V.dia) V.dia = Loja.hoje(); const t = $('.tela', L), hj = zero && (V.t === 'hoje' || V.t === 'agenda');
    troca(t, `${menu()}<div class="d-c">${topo()}<main>${TELAS[V.t]()}</main></div>`, !zero); t.dataset.t = V.t;
    if (hj) $$('.d-gr', L).forEach(g => { const a = $('.ag', g); if (a) g.scrollTop = Math.max(0, parseInt(a.style.top) - 110) });
  }

  /* ---------- folhas ---------- */
  function fFicha(id) {
    const a = Loja.ag(id); if (!a) return fechaFolha(L); const c = a.cli && Loja.cliente(a.cli), i = ETAPAS.indexOf(a.et), at = i >= 0 && i < 5, itens = [{ nome: a.servNome, preco: a.preco, gratis: a.gratis }, ...a.extras, ...(a.taxa ? [{ nome: 'Buscar e devolver', preco: a.taxa }] : [])];
    a.novo = false; L._f = ['ficha', id];
    const out = a.et === 'agendado' ? boxes().filter(b => b !== a.box && Loja.livre(b, a.dia, a.ini, a.min, a.id)) : [];
    folha(L, carroDe(a), `<div class="fi-c">${foto(a.porte, porteNome(a.porte))}<div><b>${a.nome ? esc(a.nome) : 'Sem cadastro'}</b><span class="m s">${porteNome(a.porte)}${a.placa ? `, ${esc(a.placa)}` : ''}</span><span class="tg ${a.et === 'pronto' || a.et === 'entregue' ? 'v' : a.et === 'agendado' ? '' : 'f'}">${NOME_ETAPA[a.et]}</span></div></div>
    <div class="fx"><div><span>Horário</span><b class="n">${cap(diaTxt(a.dia, 1))}, ${hr(a.ini)}</b></div><div><span>Termina</span><b class="n">${hr(a.ini + a.min)}, box ${a.box}</b></div><div><span>Total</span><b class="n">${a.gratis && !a.total ? 'Grátis' : rs(a.total)}</b></div><div><span>Pagamento</span><b>${pagNome(a.pag)}</b></div></div>
    <dl class="pre">${itens.map(x => `<div><dt>${esc(x.nome)}</dt><dd class="n">${x.gratis ? 'Grátis' : rs(x.preco)}</dd></div>`).join('')}</dl>
    ${a.busca ? `<p class="nota">${ic('truck')}Buscar e devolver em: ${esc(a.busca.end)}</p>` : ''}${a.aviso ? `<p class="nota am">${ic('clock')}Avisado do atraso. Deve começar às ${hr(a.aviso.ini)}.</p>` : ''}
    <label class="cp">Anotação sobre este carro<textarea class="in" rows="2" data-f="obs" data-id="${id}" placeholder="Ex.: risco na porta direita, deixou cadeirinha">${esc(a.obs)}</textarea></label>
    <div class="fi-a">${a.fone ? `<a class="bt" target="_blank" rel="noopener" href="${zap(a.fone, `Oi, ${primeiro(a.nome)}! Aqui é do ${Loja.cfg.nome}.`)}">${ic('message-circle')}WhatsApp</a>` : ''}${c ? `<button class="bt" data-a="cli" data-id="${c.id}">${ic('user')}Ver cliente</button>` : ''}
    ${a.et === 'agendado' || a.et === 'faltou' ? `<button class="bt" data-a="rem" data-id="${id}">${ic('calendar-days')}Remarcar</button>` : ''}${out.map(b => `<button class="bt" data-a="trocaBox" data-id="${id}" data-v="${b}">${ic('arrow-left-right')}Box ${b}</button>`).join('')}
    ${i > 0 && i < 5 ? `<button class="bt" data-a="volta" data-id="${id}">${ic('undo-2')}Voltar uma etapa</button>` : ''}${a.et === 'agendado' && a.dia === Loja.hoje() ? `<button class="bt" data-a="falta" data-id="${id}">${ic('user-x')}Não veio</button>` : ''}${i === 0 || i === 1 ? `<button class="bt d" data-a="canc" data-id="${id}">${ic('ban')}Cancelar</button>` : ''}</div>`,
      at && a.dia === Loja.hoje() ? `${a.et === 'pronto' && a.fone ? `<a class="bt l ${a.avisado ? '' : 'g'}" data-a="avisou" data-id="${id}" target="_blank" rel="noopener" href="${zap(a.fone, msg('pronto', a))}">${ic('message-circle')}${a.avisado ? 'Avisar de novo' : 'Avisar cliente'}</a>` : ''}<button class="bt l ${a.et === 'pronto' && !a.avisado && a.fone ? '' : 'g'}" data-a="avanca" data-id="${id}">${BOTAO[a.et]}</button>` : '');
  }
  function fCli(id) {
    const c = Loja.cliente(id); L._f = ['cli', id]; const v = Loja.visitas(c), d = diasSem(c), gasto = v.reduce((s, a) => s + a.total, 0), n = Loja.cfg.fidelidade, prox = Loja.e.ags.filter(a => a.cli === c.id && a.et === 'agendado' && a.dia >= Loja.hoje()).sort((x, y) => x.dia.localeCompare(y.dia))[0];
    folha(L, c.nome, `<div class="fx"><div><span>Última visita</span><b>${d == null ? 'Ainda não veio' : d ? `Há ${pl(d, 'dia', 'dias')}` : 'Hoje'}</b></div><div><span>Lavagens</span><b class="n">${v.length}</b></div><div><span>Já gastou</span><b class="n">${rs(gasto)}</b></div><div><span>Próxima</span><b>${prox ? `${cap(diaTxt(prox.dia, 1))}, ${hr(prox.ini)}` : 'Não marcada'}</b></div></div>
    <div class="ln2"><span class="gr"><b>Selos</b><span class="m s">${c.gratis ? pl(c.gratis, 'completa grátis para usar', 'completas grátis para usar') : `Faltam ${n - c.selos} para a completa grátis`}</span></span><div class="qt"><button class="bt k" data-a="selo" data-id="${id}" data-v="-1" aria-label="Tirar um selo">${ic('minus')}</button><b class="n">${c.selos}</b><button class="bt k" data-a="selo" data-id="${id}" data-v="1" aria-label="Dar um selo">${ic('plus')}</button></div></div>
    <h3>Carros</h3><ul class="c-hi">${c.carros.map(k => `<li>${foto(k.porte)}<span class="tx"><b>${esc(k.modelo)}</b><span class="m s">${porteNome(k.porte)}${k.placa ? `, ${esc(k.placa)}` : ''}</span></span></li>`).join('') || '<li class="m">Nenhum carro salvo.</li>'}</ul>
    <label class="cp">Nome<input class="in" data-f="c_nome" data-id="${id}" value="${esc(c.nome)}"></label><label class="cp">WhatsApp<input class="in" data-f="c_fone" data-id="${id}" value="${esc(c.fone)}" type="tel" inputmode="tel"></label><label class="cp">Anotação<textarea class="in" rows="2" data-f="c_nota" data-id="${id}" placeholder="Ex.: prefere pano seco no painel">${esc(c.nota)}</textarea></label>
    <h3>Histórico</h3>${v.length ? `<ul class="c-hi hs">${v.slice(0, 8).map(a => `<li><span class="tx"><b>${esc(a.servNome)}</b><span class="m s">${cap(diaTxt(a.dia))}, ${esc(carroDe(a))}</span></span><span class="n">${rs(a.total)}</span></li>`).join('')}</ul>` : '<p class="m">Nenhuma lavagem entregue ainda.</p>'}`,
      `${c.fone ? `<button class="bt l" data-a="chama" data-id="${id}">${ic('message-circle')}Chamar</button>` : ''}<button class="bt l g" data-a="marca" data-id="${id}">Marcar lavagem</button>`);
  }
  // mensagem que a pessoa confere antes de abrir o WhatsApp
  let M = null;
  function fMsg(tit, fone, txt, dep, topoH = '') { M = { tit, fone, txt, dep }; L._f = null; folha(L, tit, `${topoH}<label class="cp">Mensagem<textarea class="in" rows="7" data-f="msg">${esc(txt)}</textarea></label><p class="m s">O WhatsApp abre com esse texto. Quem envia é você.</p>`, `<a class="bt l g" id="zp" data-a="msgOk" target="_blank" rel="noopener" href="${zap(fone, txt)}">${ic('message-circle')}Abrir WhatsApp</a>`) }
  function fAtraso(id, mais) {
    const a = Loja.ag(id), nova = Loja.teto(Math.max(Loja.min(), a.ini) + mais, 5);
    fMsg('Avisar ' + quem(a), a.fone, msg('atraso', a, { nova: hr(nova) }), () => muda(L, () => { Loja.ag(id).aviso = { ini: nova, ts: +Loja.agora() } }, `${quem(a)} avisado. O app dele já mostra ${hr(nova)}.`), `<p class="m">Horário marcado: ${hr(a.ini)}. Quanto tempo a mais?</p><div class="c-hs mt">${[10, 15, 20, 30, 45, 60].map(m => `<button data-a="mais" data-id="${id}" data-v="${m}" aria-pressed="${m === mais}">${m} min</button>`).join('')}</div>`);
  }
  function fRem(id) {
    const a = Loja.ag(id); L._f = null; const o = V.rem || (V.rem = { id, dia: a.dia < Loja.hoje() ? Loja.hoje() : a.dia, ini: null }), v = Loja.vagas(o.dia, a.min, a.id);
    folha(L, 'Remarcar', `<p class="m">${esc(quem(a))}, ${esc(carroDe(a))}. Está para ${quando(a)}.</p><label class="cp">Dia<input class="in" type="date" data-f="remdia" value="${o.dia}" min="${Loja.hoje()}"></label>${v.length ? `<div class="c-hs">${v.map(x => `<button data-a="remini" data-v="${x.ini}" aria-pressed="${o.ini === x.ini}">${hr(x.ini)}</button>`).join('')}</div>` : vazio('Sem horário livre nesse dia. Tente outro.', 'calendar-x')}`, `<button class="bt l g" data-a="remok" ${o.ini == null ? 'disabled' : ''}>${o.ini == null ? 'Escolha um horário' : `Mudar para ${diaTxt(o.dia, 1)}, ${hr(o.ini)}`}</button>`);
  }
  // encaixe rápido: só porte e serviço são obrigatórios
  function vagasN() {
    const o = Loja.orcar(N), hj = N.dia === Loja.hoje(), h = Loja.horarioDe(N.dia), l = []; if (!h || !o.ok) return l;
    if (hj) { const t = Loja.piso(Loja.min(), 5), b = t >= h.ab && t + o.min <= h.fe + 30 ? (N.box && Loja.livre(N.box, N.dia, t, o.min) ? N.box : Loja.boxLivre(N.dia, t, o.min)) : 0; if (b) l.push({ ini: t, box: b, agora: 1 }) }
    for (let t = h.ab; t + o.min <= h.fe; t += 30) if (!hj || t > Loja.min()) { const b = N.boxFixo ? (Loja.livre(N.boxFixo, N.dia, t, o.min) ? N.boxFixo : 0) : Loja.boxLivre(N.dia, t, o.min); if (b) l.push({ ini: t, box: b }) }
    return l;
  }
  function fEnc() {
    L._f = null; const o = Loja.orcar(N), v = vagasN(); let s = v.find(x => x.ini === N.ini && (!N.box || x.box === N.box)) || v.find(x => x.ini === N.ini); const pediu = N.pediu && !s;
    if (!s) s = N.pediu ? v.find(x => x.ini >= N.pediu) || v[0] : v[0]; N.ini = s ? s.ini : null; N.box = s ? s.box : null; const ag = s && s.agora;
    folha(L, 'Encaixe', `<h3>Tamanho</h3><div class="sg t">${PORTES.map(p => `<button data-a="n" data-k="porte" data-v="${p.id}" aria-pressed="${N.porte === p.id}">${p.nome.replace(' ou picape', '')}</button>`).join('')}</div>
    <h3>Lavagem</h3><div class="en">${Loja.e.servicos.filter(x => !x.off && x.preco[N.porte] != null).map(x => `<button data-a="n" data-k="serv" data-v="${x.id}" aria-pressed="${N.serv === x.id}"><b>${esc(x.nome)}</b><span class="m n">${rs(x.preco[N.porte])}, ${dur(x.min[N.porte])}</span></button>`).join('')}</div>
    ${N.porte === 'moto' ? '' : `<div class="chs">${Loja.e.extras.filter(x => !x.off).map(x => `<button class="ch" data-a="nx" data-v="${x.id}" aria-pressed="${N.extras.includes(x.id)}">${esc(x.nome)}</button>`).join('')}</div>`}
    <h3>${N.dia === Loja.hoje() ? 'Horário' : 'Horário, ' + diaTxt(N.dia)}</h3>${pediu && s ? `<p class="nota am">${ic('info')}Não cabe às ${hr(N.pediu)} nesse box. O mais perto é ${hr(s.ini)}, no box ${s.box}.</p>` : ''}${v.length ? `<div class="c-hs">${v.slice(0, N.todos ? 99 : 8).map(x => `<button data-a="nh" data-v="${x.ini}" data-b="${x.box}" aria-pressed="${s.ini === x.ini}">${x.agora ? 'Agora' : hr(x.ini)}</button>`).join('')}</div>${v.length > 8 && !N.todos ? '<button class="lk" data-a="ntodos">Ver todos os horários</button>' : ''}` : vazio('Não cabe mais nesse dia. Escolha um serviço mais curto ou outro dia na Agenda.', 'calendar-x')}
    <h3>Cliente <span class="m">(se quiser)</span></h3><label class="cp">Nome<input class="in" data-f="n_nome" list="nomes" value="${esc(N.nome)}" autocomplete="off"></label><datalist id="nomes">${Loja.e.clientes.map(c => `<option value="${esc(c.nome)}">`).join('')}</datalist><label class="cp">WhatsApp<input class="in" data-f="n_fone" type="tel" inputmode="tel" value="${esc(N.fone)}" placeholder="(81) 90000-0000"></label><div class="du"><label class="cp">Carro e cor<input class="in" data-f="n_modelo" value="${esc(N.modelo)}"></label><label class="cp">Placa<input class="in" data-f="n_placa" value="${esc(N.placa)}" maxlength="8"></label></div>
    <h3>Pagamento</h3><div class="sg t">${PAGAMENTOS.map(p => `<button data-a="n" data-k="pag" data-v="${p.id}" aria-pressed="${N.pag === p.id}">${p.nome}</button>`).join('')}</div>`, `<div class="tt"><strong class="n">${rs(o.total)}</strong><span class="m s">${s ? `${ag ? 'Agora' : hr(s.ini)}, box ${s.box}` : 'Sem horário'}</span></div><button class="bt g" data-a="nok" ${s ? '' : 'disabled'}>${ag ? 'Receber carro' : 'Marcar'}</button>`);
  }
  const refaz = () => { if (L._f && folhaAberta(L)) (L._f[0] === 'ficha' ? fFicha : fCli)(L._f[1]) };
  const go = (f, t, x) => { const r = muda(L, f, t, x); return r };

  const A = {
    fechar: () => { fechaFolha(L); L._f = null; V.rem = null }, ir: d => { V.t = d.v; V.ajA = false; if (d.v === 'agenda') V.dia = Loja.hoje(); A.fechar(); desenha(true) },
    hv: d => { V.hv = d.v; desenha(true) }, feitos: () => { V.feitos = !V.feitos; desenha() },
    ficha: d => { fFicha(+d.id); desenha() }, cli: d => fCli(+d.id),
    avanca: d => { const r = go(() => Loja.avancar(+d.id), ({ a, selo }) => `${carroDe(a)} ${DISSE[a.et]}.${selo === 'ganhou' ? ` ${quem(a)} ganhou uma completa grátis!` : selo ? ` Selo de ${quem(a)} somado.` : ''}`); if (r) { const e = r.r.a.et; if (e === 'entregue') A.fechar(); else refaz() } },
    avisou: d => { const a = Loja.ag(d.id); if (!a.avisado) setTimeout(() => { go(() => { Loja.ag(d.id).avisado = +Loja.agora() }, `Aviso aberto no WhatsApp de ${quem(a)}.`); refaz() }, 0) },
    volta: d => { go(() => Loja.voltar(+d.id), a => `${carroDe(a)} voltou para ${NOME_ETAPA[a.et].toLowerCase()}.`); refaz() },
    falta: d => { A.fechar(); go(() => Loja.faltou(+d.id), a => `${quem(a)} marcado como não veio. O horário ficou livre.`) },
    canc: d => { A.fechar(); go(() => Loja.cancelar(+d.id), a => `Horário de ${quem(a)} cancelado.`) },
    trocaBox: d => { go(() => Loja.mudarBox(+d.id, +d.v), a => `${carroDe(a)} passou para o box ${a.box}.`); refaz() },
    atraso: d => fAtraso(+d.id, 15), mais: d => fAtraso(+d.id, +d.v),
    msgOk: () => { const f = M && M.dep; setTimeout(() => { A.fechar(); f && f() }, 0) },
    chama: d => { const c = Loja.cliente(d.id), n = diasSem(c); fMsg('Chamar ' + primeiro(c.nome), c.fone, n != null && n > 6 ? msg('saudade', { nome: c.nome, modelo: (c.carros[0] || {}).modelo || 'carro', porte: 'hatch' }, { dias: n }) : `Oi, ${primeiro(c.nome)}! Aqui é do ${Loja.cfg.nome}.`) },
    rem: d => { V.rem = null; fRem(+d.id) }, remini: d => { V.rem.ini = +d.v; fRem(V.rem.id) },
    remok: () => { const o = V.rem, r = go(() => Loja.remarcar(o.id, o.dia, o.ini), a => `${quem(a)} remarcado para ${quando(a)}.`); if (r) A.fechar(); else { o.ini = null; fRem(o.id) } },
    encaixe: d => { const dia = d.dia || (V.t === 'agenda' && V.dia >= Loja.hoje() ? V.dia : Loja.hoje()); const s = Loja.e.servicos.find(x => !x.off && x.id === 'completa') || Loja.e.servicos.find(x => !x.off); if (!Loja.horarioDe(dia)) return aviso(L, 'Esse dia está fechado. Abra o dia ou escolha outro.'); if (!s) return aviso(L, 'Ative um serviço em Ajustes para marcar.'); const t = d.ini ? +d.ini : null; N = { dia, porte: 'hatch', serv: s.id, extras: [], ini: t, pediu: t && (dia !== Loja.hoje() || t > Loja.min()) ? t : null, box: d.box ? +d.box : null, boxFixo: null, nome: '', fone: '', modelo: '', placa: '', pag: 'pix', cli: null }; fEnc() },
    marca: d => { const c = Loja.cliente(d.id), k = c.carros[0] || {}; A.encaixe({}); if (!N) return; Object.assign(N, { nome: c.nome, fone: c.fone, cli: c.id, modelo: k.modelo || '', placa: k.placa || '', porte: k.porte || 'hatch', todos: true }); fEnc() },
    n: d => { N[d.k] = d.v; if (d.k === 'porte') { if (d.v === 'moto') N.extras = []; if (Loja.servico(N.serv).preco[d.v] == null) N.serv = (Loja.e.servicos.find(x => !x.off && x.preco[d.v] != null) || {}).id } if (N.pediu) { N.ini = N.pediu } fEnc() },
    nx: d => { N.extras = N.extras.includes(d.v) ? N.extras.filter(x => x !== d.v) : [...N.extras, d.v]; fEnc() }, nh: d => { N.ini = +d.v; N.box = +d.b; N.pediu = null; fEnc() }, ntodos: () => { N.todos = true; fEnc() },
    nok: () => { const v = vagasN().find(x => x.ini === N.ini), ag = v && v.agora; if (N.fone && Loja.soNum(N.fone).length < 10) { aviso(L, 'O WhatsApp está incompleto. Escreva com DDD ou deixe em branco.'); $('[data-f=n_fone]', L).focus(); return } const r = go(() => Loja.agendar({ ...N, nome: N.nome.trim(), modelo: N.modelo.trim(), placa: N.placa.trim().toUpperCase(), encaixe: true, chegou: ag }), a => ag ? `${carroDe(a)} recebido no box ${a.box}.` : `Marcado para ${quando(a)}, no box ${a.box}.`); if (r) A.fechar(); else fEnc() },
    vdia: d => { V.dia = d.v; desenha(true) }, vhoje: () => { V.dia = Loja.hoje(); desenha(true) }, semana: d => { V.dia = Loja.somaDia(V.dia, +d.v); desenha(true) },
    fechaDia: () => { const d = V.dia, n = Loja.doDia(d).filter(a => a.et === 'agendado').length; go(e => { e.fechados[d] = 1 }, `${cap(diaTxt(d))} fechado.${n ? ` Atenção: ${pl(n, 'cliente já marcou', 'clientes já marcaram')}.` : ' Ninguém consegue marcar.'}`) }, abreDia: () => { const d = V.dia; go(e => { delete e.fechados[d] }, `${cap(diaTxt(d))} aberto de novo.`) },
    filtro: d => { V.filtro = d.v; desenha() }, selo: d => { const n = Loja.cfg.fidelidade; go(() => { const c = Loja.cliente(d.id); c.selos += +d.v; if (c.selos < 0) c.selos = 0; if (c.selos >= n) { c.selos = 0; c.gratis++ } }, 'Selos ajustados.'); refaz() },
    per: d => { V.per = +d.v; desenha() }, tabela: () => { V.tabela = !V.tabela; desenha() }, dica: d => aviso(L, d.t),
    aj: d => { V.aj = d.v; V.ajA = true; desenha() }, ajV: () => { V.ajA = false; desenha() },
    cor: d => go(e => { e.cfg.cor = d.v }, 'Cor trocada.'), tema: d => { go(e => { e.cfg.tema = d.v }, '') },
    boxes: d => { const n = Loja.cfg.boxes + +d.v; if (n < 1 || n > 6) return aviso(L, n < 1 ? 'Precisa de pelo menos 1 box.' : 'O máximo aqui são 6 boxes.'); if (+d.v < 0 && Loja.e.ags.some(a => a.box > n && a.dia >= Loja.hoje() && ['agendado', 'recebido', 'lavando', 'acabamento', 'pronto'].includes(a.et))) return aviso(L, `O box ${n + 1} ainda tem carro marcado. Passe para outro box antes.`); go(e => { e.cfg.boxes = n }, pl(n, 'box', 'boxes') + ' na agenda.') },
    diaOn: d => go(e => { const h = e.cfg.horario[+d.v]; h.on = !h.on }, 'Horário salvo.'),
    servOn: d => go(() => { const s = Loja.servico(d.id); if (!s.off && Loja.e.servicos.filter(x => !x.off).length === 1) { const e = new Error('Deixe pelo menos um serviço ligado.'); e.simples = true; throw e } s.off = !s.off }, 'Serviço atualizado.'),
    exOn: d => go(() => { const s = Loja.extra(d.id); s.off = !s.off }, 'Extra atualizado.'), buscaOn: () => go(e => { e.cfg.busca.on = !e.cfg.busca.on }, 'Entrega atualizada.'),
    fid: d => { const n = Loja.cfg.fidelidade + +d.v; if (n < 3 || n > 20) return aviso(L, 'Use de 3 a 20 selos.'); go(e => { e.cfg.fidelidade = n; e.clientes.forEach(c => { if (c.selos >= n) { c.selos -= n; c.gratis++ } }) }, `Agora são ${n} selos.`) },
    link: async () => { const u = location.href.split(/[?#]/)[0] + '?nome=' + encodeURIComponent(Loja.cfg.nome) + '&cor=' + Loja.cfg.cor.slice(1).toUpperCase(); try { await navigator.clipboard.writeText(u); aviso(L, 'Link copiado.') } catch (e) { folha(L, 'Link personalizado', `<p class="m">Copie o link abaixo.</p><textarea class="in" rows="4" readonly>${esc(u)}</textarea>`) } },
    zerar: () => folha(L, 'Recomeçar demonstração?', '<p>Tudo o que foi mudado neste aparelho volta ao exemplo inicial. Não dá para desfazer.</p>', '<button class="bt l" data-a="fechar">Deixar como está</button><button class="bt l d" data-a="zok">Recomeçar</button>'),
    zok: () => { A.fechar(); Loja.recomecar(true); V.dia = Loja.hoje(); V.t = 'hoje'; desenha(true); aviso(L, 'Demonstração recomeçada.') }
  };
  const guarda = (i, t, f, x) => { if (t === 'change') go(f, x) };
  const numero = (i, vazioOk) => { const s = i.value.trim().replace(',', '.'); if (!s && vazioOk) return null; const n = Number(s); return Number.isFinite(n) && n >= 0 && s ? n : undefined };
  const num = (i, t, aplica, vazioOk) => { if (t !== 'change') return; const n = numero(i, vazioOk); if (n === undefined) { aviso(L, 'Digite só números.'); $('.tela', L)._h = ''; return desenha() } go(() => aplica(n), 'Salvo. O que já foi agendado não muda.') };
  const F = {
    busca: i => { V.busca = i.value; const x = $('#dcl', L); x.innerHTML = listaCli(); $('.tela', L)._h = '' },
    obs: (i, t) => guarda(i, t, () => { Loja.ag(i.dataset.id).obs = i.value.trim() }, 'Anotação salva.'),
    c_nome: (i, t) => { if (t === 'change' && i.value.trim().length < 2) { aviso(L, 'O nome não pode ficar vazio.'); return refaz() } guarda(i, t, () => { const c = Loja.cliente(i.dataset.id); c.nome = i.value.trim(); Loja.e.ags.forEach(a => { if (a.cli === c.id) a.nome = c.nome }) }, 'Nome salvo.') },
    c_fone: (i, t) => { i.value = fmtFone(i.value); guarda(i, t, () => { const c = Loja.cliente(i.dataset.id); c.fone = i.value; Loja.e.ags.forEach(a => { if (a.cli === c.id) a.fone = c.fone }) }, 'Telefone salvo.') },
    c_nota: (i, t) => guarda(i, t, () => { Loja.cliente(i.dataset.id).nota = i.value.trim() }, 'Anotação salva.'),
    msg: i => { M.txt = i.value; $('#zp', L).href = zap(M.fone, M.txt) },
    remdia: i => { if (i.value && i.value >= Loja.hoje()) { V.rem.dia = i.value; V.rem.ini = null; fRem(V.rem.id) } },
    n_nome: i => { N.nome = i.value; const c = Loja.e.clientes.find(x => x.nome === i.value); if (c && N.cli !== c.id) { const k = c.carros[0] || {}; Object.assign(N, { cli: c.id, fone: c.fone, modelo: k.modelo || '', placa: k.placa || '', porte: k.porte || N.porte }); if (N.porte === 'moto') N.extras = []; fEnc() } else if (!c) N.cli = null },
    n_fone: i => { i.value = N.fone = fmtFone(i.value) }, n_modelo: i => N.modelo = i.value, n_placa: i => { i.value = N.placa = i.value.toUpperCase() },
    g_nome: (i, t) => { if (t === 'change' && !i.value.trim()) { i.value = Loja.cfg.nome; return aviso(L, 'O nome não pode ficar vazio.') } guarda(i, t, e => { e.cfg.nome = i.value.trim() }, 'Nome salvo.') },
    g_fone: (i, t) => { i.value = fmtFone(i.value); guarda(i, t, e => { e.cfg.fone = i.value }, 'WhatsApp salvo.') }, g_end: (i, t) => guarda(i, t, e => { e.cfg.end = i.value.trim() }, 'Endereço salvo.'),
    cor: (i, t) => guarda(i, t, e => { e.cfg.cor = i.value }, 'Cor trocada.'),
    h_ab: (i, t) => F.hora(i, t, 'ab'), h_fe: (i, t) => F.hora(i, t, 'fe'),
    hora: (i, t, k) => { if (t !== 'change') return; const h = Loja.cfg.horario[+i.dataset.v], n = { ...h, [k]: +i.value }; if (n.fe - n.ab < 60) { aviso(L, 'O horário de fechar precisa ser depois do de abrir.'); i.value = h[k]; return } go(e => { e.cfg.horario[+i.dataset.v][k] = +i.value }, 'Horário salvo.') },
    s_nome: (i, t) => { if (t === 'change' && !i.value.trim()) { i.value = Loja.servico(i.dataset.id).nome; return aviso(L, 'O serviço precisa de um nome.') } guarda(i, t, () => { Loja.servico(i.dataset.id).nome = i.value.trim() }, 'Nome salvo.') },
    s_preco: (i, t) => num(i, t, n => { const s = Loja.servico(i.dataset.id); s.preco[i.dataset.v] = n; if (n != null && !s.min[i.dataset.v]) s.min[i.dataset.v] = 60 }, true),
    s_min: (i, t) => num(i, t, n => { Loja.servico(i.dataset.id).min[i.dataset.v] = Math.max(15, Loja.teto(n, 15)) }),
    x_preco: (i, t) => num(i, t, n => { Loja.extra(i.dataset.id).preco = n }), x_min: (i, t) => num(i, t, n => { Loja.extra(i.dataset.id).min = Loja.teto(n, 15) }),
    taxa: (i, t) => num(i, t, n => { Loja.cfg.busca.taxa = n }),
    m_pronto: (i, t) => F.m(i, t, 'pronto'), m_atraso: (i, t) => F.m(i, t, 'atraso'), m_saudade: (i, t) => F.m(i, t, 'saudade'),
    m: (i, t, k) => { if (t === 'change' && i.value.trim()) go(e => { e.cfg.msg[k] = i.value.trim() }, 'Mensagem salva.') }
  };
  return {
    montar(l) { L = l; escuta(L, A, F); desenha(true) },
    atualizar() { if (!L || L.hidden) return; const f = document.activeElement; if (f && L.contains(f) && f.matches('input,select,textarea')) return; desenha() },
    aoMudar() { if (L && !L.hidden) desenha() }
  };
})();
