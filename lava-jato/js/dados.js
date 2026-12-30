'use strict';
/* =====================================================================
   DADOS E REGRAS. Só este arquivo lê e grava.
   Para ligar no Supabase: trocar ler() e gravar() aqui embaixo.
   O resto do app só usa as funções do objeto Loja.
   ===================================================================== */
const ETAPAS = ['agendado', 'recebido', 'lavando', 'acabamento', 'pronto', 'entregue'];
const NOME_ETAPA = { agendado: 'Agendado', recebido: 'Recebido', lavando: 'Lavando', acabamento: 'Acabamento', pronto: 'Pronto', entregue: 'Entregue', faltou: 'Não veio', cancelado: 'Cancelado' };
const PORTES = [
  { id: 'hatch', nome: 'Hatch', ex: 'Onix, HB20, Mobi' },
  { id: 'sedan', nome: 'Sedan', ex: 'Corolla, Virtus, Cronos' },
  { id: 'suv', nome: 'SUV ou picape', ex: 'Compass, Strada, Hilux' },
  { id: 'moto', nome: 'Moto', ex: 'CG, Biz, Fazer' }
];
const PAGAMENTOS = [{ id: 'pix', nome: 'Pix', ico: 'qr-code' }, { id: 'cartao', nome: 'Cartão', ico: 'credit-card' }, { id: 'dinheiro', nome: 'Dinheiro', ico: 'banknote' }];
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

const Loja = (() => {
  const CHAVE = 'lavajato-demo-v1', DIA = 864e5;
  const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) } catch (e) { return null } };
  const gravar = d => { try { localStorage.setItem(CHAVE, JSON.stringify(d)) } catch (e) { /* sem espaço ou bloqueado: segue só na memória */ } };

  let E = null;
  const ouvintes = [];
  const avisa = () => ouvintes.forEach(f => f());
  const salvar = () => { E.salvo = Date.now(); gravar(E); avisa() };

  /* ---------- tempo ---------- */
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const data = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d) };
  const agora = () => new Date(Date.now() + E.desvio);
  const hoje = () => iso(agora());
  const min = () => { const d = agora(); return d.getHours() * 60 + d.getMinutes() };
  const somaDia = (s, n) => { const d = data(s); d.setDate(d.getDate() + n); return iso(d) };
  const difDias = (a, b) => Math.round((data(b) - data(a)) / DIA);
  const minDe = ts => { const d = new Date(ts); return d.getHours() * 60 + d.getMinutes() };
  const teto = (n, p) => Math.ceil(n / p) * p, piso = (n, p) => Math.floor(n / p) * p;

  /* ---------- dados de fábrica ---------- */
  const cfgPadrao = () => ({
    nome: 'Lava-jato do Bairro', cor: '#1f5fbf', fone: '(81) 90000-0100', end: 'Rua das Acácias, 120, Paulista',
    boxes: 3, fidelidade: 10, busca: { on: true, taxa: 15 }, tema: '',
    horario: [{ on: false, ab: 480, fe: 840 }, ...Array.from({ length: 5 }, () => ({ on: true, ab: 480, fe: 1080 })), { on: true, ab: 480, fe: 960 }],
    msg: {
      pronto: 'Oi, {nome}! Seu {carro} está pronto aqui no {loja}. Pode vir buscar até as {fecha}. Total: {total}.',
      atraso: 'Oi, {nome}! Aqui é do {loja}. O carro antes do seu atrasou um pouco e o seu horário das {hora} deve começar por volta das {nova}. Se preferir outro horário, é só me dizer.',
      saudade: 'Oi, {nome}! Faz {dias} dias que o seu {carro} não passa aqui no {loja}. Quer marcar uma lavagem para esta semana?'
    }
  });
  const servicosPadrao = () => [
    { id: 'ducha', nome: 'Ducha rápida', foto: 'ducha', desc: 'Tira a poeira e o barro do dia a dia.', inclui: [['ducha', 'Jato de água em todo o carro'], ['secagem', 'Secagem com pano']], preco: { hatch: 30, sedan: 35, suv: 45, moto: 20 }, min: { hatch: 30, sedan: 30, suv: 45, moto: 30 } },
    { id: 'completa', nome: 'Lavagem completa', foto: 'esponja', desc: 'Por fora com espuma e por dentro aspirado.', inclui: [['esponja', 'Lavagem com espuma'], ['roda', 'Rodas e pneus'], ['aspiracao', 'Aspiração por dentro'], ['secagem', 'Secagem com pano']], preco: { hatch: 60, sedan: 70, suv: 90, moto: 35 }, min: { hatch: 60, sedan: 60, suv: 75, moto: 45 } },
    { id: 'cera', nome: 'Completa com cera', foto: 'cera', desc: 'A completa e mais brilho e proteção na pintura.', inclui: [['esponja', 'Lavagem com espuma'], ['roda', 'Rodas e pneus'], ['aspiracao', 'Aspiração por dentro'], ['cera', 'Cera em toda a pintura']], preco: { hatch: 90, sedan: 105, suv: 130, moto: 55 }, min: { hatch: 90, sedan: 90, suv: 120, moto: 60 } },
    { id: 'interna', nome: 'Higienização interna', foto: 'banco', desc: 'Limpeza funda de bancos, teto e carpete.', inclui: [['aspiracao', 'Aspiração do carpete'], ['banco', 'Lavagem dos bancos']], preco: { hatch: 180, sedan: 200, suv: 250, moto: null }, min: { hatch: 180, sedan: 180, suv: 210, moto: null } }
  ];
  const extrasPadrao = () => [
    { id: 'motor', nome: 'Limpeza do motor', foto: 'motor', preco: 30, min: 15, moto: false },
    { id: 'pet', nome: 'Pelos de pet', foto: 'pet', preco: 25, min: 30, moto: false },
    { id: 'couro', nome: 'Hidratação de couro e plásticos', foto: 'couro', preco: 40, min: 30, moto: false },
    { id: 'cheiro', nome: 'Aromatizante', foto: 'cheirinho', preco: 10, min: 0, moto: false }
  ];

  /* ---------- exemplo: 62 dias para trás, hoje cheio e a semana que vem ---------- */
  function semear(antigo) {
    const base = {
      v: 1, seq: 1, desvio: 0, cfg: cfgPadrao(), servicos: servicosPadrao(), extras: extrasPadrao(),
      clientes: [], ags: [], fechados: {}, eu: 1, visto: {}
    };
    if (antigo) { base.cfg = antigo.cfg; base.servicos = antigo.servicos; base.extras = antigo.extras }
    E = base;
    const real = new Date(); E.semeado = iso(real);
    const ds = real.getDay(), H = E.cfg.horario;
    if (!H[ds].on) { H[ds] = { on: true, ab: 480, fe: 960 }; if (ds === 0) H[1].on = false }
    const m0 = real.getHours() * 60 + real.getMinutes(), h = H[ds];
    if (m0 < h.ab + 105 || m0 > h.fe - 150) E.desvio = (h.ab + 142 - m0) * 6e4;

    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, um = l => l[Math.floor(r() * l.length)];
    const H0 = hoje(), q = piso(min(), 15), ts = (dia, m) => +data(dia) + m * 6e4;
    const C = [
      ['Marina Costa', 'Onix branco', 'hatch', [7, 14, 21, 28, 35, 42, 49, 56, 61]], ['Paulo Lima', 'Corolla prata', 'sedan', [12, 26, 40, 55]],
      ['Carla Mendes', 'Compass cinza', 'suv', [9, 20, 33, 47]], ['Jorge Andrade', 'Strada branca', 'suv', [6, 13, 22, 29, 36, 43, 58]],
      ['Beatriz Nunes', 'HB20 vermelho', 'hatch', [15, 30, 48]], ['Tiago Ramos', 'CG 160 preta', 'moto', [5, 12, 19, 27, 34, 41, 50, 57]],
      ['Luciana Prado', 'Kicks azul', 'suv', [38, 52]], ['Renato Silveira', 'Virtus cinza', 'sedan', [10, 24, 39]],
      ['Célia Moura', 'Mobi branco', 'hatch', [18, 44]], ['Anderson Freitas', 'Hilux prata', 'suv', [8, 16, 23, 31, 45, 54]],
      ['Patrícia Gomes', 'Argo branco', 'hatch', [11, 32]], ['Eduardo Sales', 'Civic preto', 'sedan', [17, 37, 51]],
      ['Vanessa Brito', 'Biz vermelha', 'moto', [4, 25, 46]], ['Rogério Cunha', 'Toro vinho', 'suv', [45, 59]],
      ['Simone Teles', 'Kwid laranja', 'hatch', [52]], ['Fábio Matos', 'Cronos azul', 'sedan', [3, 21, 40]],
      ['Aline Souza', 'Renegade verde', 'suv', [2, 28, 53]], ['Wagner Pires', 'Polo prata', 'hatch', [33, 47, 60]]
    ];
    C.forEach(([nome, modelo, porte], i) => E.clientes.push({ id: i + 1, nome, fone: '(81) 90000-' + String(i + 1).padStart(4, '0'), end: i === 0 ? 'Rua do Sol, 45, Janga' : '', carros: [{ id: 1, modelo, placa: 'DEM' + (i % 9 + 1) + 'ABCDEFGHJ'[i % 9] + String(10 + i * 3), porte }], selos: 0, gratis: 0, nota: '' }));
    E.clientes[8].nota = 'Prefere cera sem cheiro forte.';

    const novo = (o) => {
      const sv = E.servicos.find(x => x.id === o.serv), ex = (o.extras || []).map(id => E.extras.find(x => x.id === id));
      const preco = sv.preco[o.porte] ?? 0, mi = (sv.min[o.porte] ?? 60) + ex.reduce((a, x) => a + x.min, 0);
      const c = o.cli ? E.clientes[o.cli - 1] : null, k = c && c.carros[0];
      const a = { id: E.seq++, cli: o.cli || null, nome: c ? c.nome : '', fone: c ? c.fone : '', modelo: k ? k.modelo : '', placa: k ? k.placa : '', porte: o.porte, serv: sv.id, servNome: sv.nome, extras: ex.map(x => ({ id: x.id, nome: x.nome, preco: x.preco })), preco, taxa: 0, total: preco + ex.reduce((s2, x) => s2 + x.preco, 0), min: mi, dia: o.dia, ini: o.ini, box: o.box, et: o.et || 'agendado', pag: o.pag || 'pix', busca: null, h: {}, obs: '', gratis: false, orig: o.cli ? 'app' : 'balcao' };
      return a;
    };
    const durDe = (serv, porte, ex = []) => (E.servicos.find(x => x.id === serv).min[porte] ?? 60) + ex.reduce((a, id) => a + E.extras.find(x => x.id === id).min, 0);
    const entregue = a => { const t = ts(a.dia, a.ini); a.h = { recebido: t, lavando: t + 3e5, acabamento: t + a.min * 45e3, pronto: t + a.min * 6e4, entregue: t + (a.min + 12) * 6e4 }; a.et = 'entregue'; a.avisado = a.h.pronto; if (a.cli) selo(a) };
    const sorteia = () => { const p = um(['hatch', 'hatch', 'hatch', 'sedan', 'sedan', 'suv', 'suv', 'moto']); let sv = um(['ducha', 'ducha', 'completa', 'completa', 'completa', 'cera', 'completa', 'interna']); if (p === 'moto' && sv === 'interna') sv = 'ducha'; return { porte: p, serv: sv, extras: p !== 'moto' && r() < .25 ? [um(['motor', 'cheiro', 'pet', 'cheiro'])] : [], pag: um(['pix', 'pix', 'pix', 'cartao', 'cartao', 'dinheiro']) } };

    // dias que já passaram
    for (let d = 62; d >= 1; d--) {
      const dia = somaDia(H0, -d), hh = H[data(dia).getDay()]; if (!hh.on) continue;
      const jobs = [];
      C.forEach(([, , porte, v], i) => { if (v.some(x => x === d || (x === d - 1 && !H[data(somaDia(H0, -(d - 1))).getDay()].on))) jobs.push({ cli: i + 1, porte, serv: porte === 'moto' ? 'completa' : um(['completa', 'completa', 'cera', 'ducha']), pag: um(['pix', 'cartao', 'pix']) }) });
      const n = data(dia).getDay() === 6 ? 11 : 5 + Math.floor(r() * 4); for (let i = 0; i < n; i++) i < 3 ? jobs.splice(Math.floor(r() * (jobs.length + 1)), 0, sorteia()) : jobs.push(sorteia());
      const fim = Array.from({ length: E.cfg.boxes }, () => hh.ab + um([0, 30, 60, 90, 120]));
      jobs.forEach(j => { let b = fim.indexOf(Math.min(...fim)); const ini = fim[b] + um([0, 15, 30, 30, 60]), du = durDe(j.serv, j.porte, j.extras); if (ini + du > hh.fe) return; const a = novo({ ...j, dia, ini, box: b + 1 }); fim[b] = a.ini + a.min; entregue(a); E.ags.push(a) });
    }
    [[12, 5], [11, 18], [16, 12]].forEach(([cli, d]) => { let dia = somaDia(H0, -d); if (!H[data(dia).getDay()].on) dia = somaDia(dia, -1); const c = E.clientes[cli - 1]; const a = novo({ cli, porte: c.carros[0].porte, serv: 'completa', dia, ini: H[data(dia).getDay()].ab + 480 - 60, box: 1 }); a.et = 'faltou'; E.ags.push(a) });

    // hoje, em volta da hora atual
    const pe = (cli, serv, box, ini, extra = {}) => { const c = cli ? E.clientes[cli - 1].carros[0] : null; const a = novo({ cli, serv, box, ini, porte: c ? c.porte : extra.porte, dia: H0, extras: extra.extras, pag: extra.pag }); if (ini < h.ab || ini + a.min > h.fe || E.ags.some(b => b.dia === H0 && b.box === box && b.ini < ini + a.min && ini < b.ini + b.min)) return null; E.ags.push(a); return a };
    let a = pe(3, 'completa', 1, q - 90, { pag: 'cartao' }); if (a) { a.et = 'acabamento'; a.h = { recebido: ts(H0, q - 93), lavando: ts(H0, q - 85), acabamento: ts(H0, q - 20) } }
    a = pe(2, 'completa', 1, q + 15); a = pe(4, 'ducha', 1, q + 90); pe(16, 'cera', 1, q + 210, { pag: 'cartao' });
    a = pe(1, 'completa', 2, q - 30); if (a) { a.et = 'lavando'; a.h = { recebido: ts(H0, q - 34), lavando: ts(H0, q - 27) } }
    pe(10, 'cera', 2, q + 45, { extras: ['motor'] }); pe(11, 'completa', 2, q + 240);
    a = pe(8, 'cera', 3, q - 105); if (a) { a.et = 'pronto'; a.h = { recebido: ts(H0, q - 107), lavando: ts(H0, q - 100), acabamento: ts(H0, q - 40), pronto: ts(H0, q - 6) } }
    a = pe(6, 'completa', 3, q, { pag: 'dinheiro' }); if (a) { a.et = 'recebido'; a.h = { recebido: ts(H0, q - 2) } }
    pe(9, 'interna', 3, q + 75);
    for (let b = 1; b <= 3; b++) { let t = h.ab; for (let i = 0; i < 12; i++) { const j = sorteia(); const du = durDe(j.serv, j.porte, j.extras); if (t + du > q - 15) { t += 15; continue } const x = pe(null, j.serv, b, t, j); if (x) { entregue(x); t += x.min + 15 } else t += 15 } }
    // próximos dias
    const fut = [[1, [[5, 'completa', 1, 540], [12, 'cera', 2, 600], [13, 'completa', 3, 510], [17, 'completa', 1, 840]]], [2, [[4, 'completa', 1, 480], [3, 'ducha', 2, 660], [9, 'cera', 2, 780]]], [3, [[10, 'completa', 1, 570], [2, 'cera', 2, 540], [6, 'completa', 3, 600], [11, 'interna', 3, 690]]], [5, [[8, 'completa', 1, 600], [16, 'completa', 2, 840]]]];
    fut.forEach(([d, l]) => { const dia = somaDia(H0, d), hh = H[data(dia).getDay()]; if (!hh.on) return; l.forEach(([cli, serv, box, ini]) => { const x = novo({ cli, serv, box, ini, porte: E.clientes[cli - 1].carros[0].porte, dia }); if (ini + x.min <= hh.fe) E.ags.push(x) }) });
    E.salvo = Date.now(); gravar(E);
  }

  /* ---------- consultas ---------- */
  const ag = id => E.ags.find(a => a.id === +id), cliente = id => E.clientes.find(c => c.id === +id);
  const servico = id => E.servicos.find(s => s.id === id), extra = id => E.extras.find(s => s.id === id);
  const horarioDe = dia => { const h = E.cfg.horario[data(dia).getDay()]; return h.on && !E.fechados[dia] ? h : null };
  const doDia = dia => E.ags.filter(a => a.dia === dia && a.et !== 'cancelado' && a.et !== 'faltou').sort((a, b) => a.ini - b.ini || a.box - b.box);
  const noBox = a => ['recebido', 'lavando', 'acabamento'].includes(a.et);

  // quando este carro deve sair do box
  function fimPrevisto(a) {
    if (a.et === 'pronto' || a.et === 'entregue') return Math.min(a.ini + a.min, a.h.pronto ? Math.max(a.ini + 5, minDe(a.h.pronto)) : a.ini + a.min);
    const f = a.ini + a.min;
    return noBox(a) && a.dia === hoje() ? Math.max(f, min() + 5) : f;
  }
  const passou = a => noBox(a) && a.dia === hoje() ? Math.max(0, min() - a.ini - a.min) : 0;
  const naoChegou = a => a.et === 'agendado' && a.dia === hoje() && min() >= a.ini + 10;
  const proximoNoBox = a => doDia(a.dia).find(b => b.box === a.box && b.id !== a.id && b.et === 'agendado' && b.ini >= a.ini);

  function livre(box, dia, ini, dur, ignora) {
    if (box > E.cfg.boxes) return false;
    return !E.ags.some(a => a.dia === dia && a.box === box && a.id !== ignora && a.et !== 'cancelado' && a.et !== 'faltou' && a.ini < ini + dur && ini < fimPrevisto(a));
  }
  function boxLivre(dia, ini, dur, ignora) { for (let b = 1; b <= E.cfg.boxes; b++) if (livre(b, dia, ini, dur, ignora)) return b; return 0 }
  function vagas(dia, dur, ignora) {
    const h = horarioDe(dia), l = []; if (!h || !dur) return l;
    const m = dia === hoje() ? min() + 10 : -1;
    if (dia < hoje()) return l;
    for (let t = h.ab; t + dur <= h.fe; t += 30) if (t >= m) { const b = boxLivre(dia, t, dur, ignora); if (b) l.push({ ini: t, box: b }) }
    return l;
  }
  function orcar(d) { // preço e tempo na hora
    const s = servico(d.serv); if (!s || !d.porte || s.preco[d.porte] == null) return { itens: [], total: 0, min: 0, ok: false };
    const itens = [{ nome: s.nome, preco: d.gratis ? 0 : s.preco[d.porte], gratis: d.gratis }]; let m = s.min[d.porte];
    (d.extras || []).forEach(id => { const x = extra(id); if (x && !(d.porte === 'moto' && x.moto === false)) { itens.push({ id, nome: x.nome, preco: x.preco }); m += x.min } });
    if (d.busca) itens.push({ nome: 'Buscar e devolver em casa', preco: E.cfg.busca.taxa, taxa: true });
    return { itens, total: itens.reduce((a, i) => a + i.preco, 0), min: m, ok: true };
  }

  /* ---------- fidelidade ---------- */
  function selo(a) {
    const c = cliente(a.cli); if (!c || a.gratis || a.selo) return false;
    a.selo = true; c.selos++;
    if (c.selos >= E.cfg.fidelidade) { c.selos = 0; c.gratis++; return 'ganhou' }
    return 'selo';
  }

  /* ---------- ações ---------- */
  const erro = t => { const e = new Error(t); e.simples = true; throw e };
  function agendar(d) {
    const o = orcar(d); if (!o.ok) erro('Escolha o carro e a lavagem.');
    const h = horarioDe(d.dia); if (!h) erro('Nesse dia o lava-jato está fechado. Escolha outro dia.');
    let box = d.box && livre(d.box, d.dia, d.ini, o.min) ? d.box : boxLivre(d.dia, d.ini, o.min);
    if (!box) erro('Esse horário acabou de ser ocupado. Escolha outro.');
    if (d.ini + o.min > h.fe + (d.encaixe ? 30 : 0)) erro('Não dá tempo de terminar antes de fechar. Escolha um horário mais cedo.');
    let c = d.cli ? cliente(d.cli) : null;
    if (!c && d.nome && d.fone) c = E.clientes.find(x => soNum(x.fone) === soNum(d.fone));
    if (!c && d.nome) { c = { id: Math.max(0, ...E.clientes.map(x => x.id)) + 1, nome: d.nome, fone: d.fone || '', end: '', carros: [], selos: 0, gratis: 0, nota: '' }; E.clientes.push(c) }
    if (c) {
      if (d.doCliente) { c.nome = d.nome; c.fone = d.fone; if (d.busca) c.end = d.end }
      if (d.modelo) { const k = c.carros.find(x => (d.placa && x.placa === d.placa) || x.modelo.toLowerCase() === d.modelo.toLowerCase()); if (k) { k.porte = d.porte; if (d.placa) k.placa = d.placa } else c.carros.push({ id: Math.max(0, ...c.carros.map(x => x.id)) + 1, modelo: d.modelo, placa: d.placa || '', porte: d.porte }) }
      if (d.gratis) { if (!c.gratis) erro('Não há lavagem grátis disponível.'); c.gratis-- }
    }
    const taxa = o.itens.filter(i => i.taxa).reduce((a, i) => a + i.preco, 0), s = servico(d.serv);
    const a = { id: E.seq++, cli: c ? c.id : null, nome: d.nome || (c ? c.nome : ''), fone: d.fone || (c ? c.fone : ''), modelo: d.modelo || '', placa: d.placa || '', porte: d.porte, serv: d.serv, servNome: s.nome, extras: o.itens.filter(i => i.id).map(i => ({ id: i.id, nome: i.nome, preco: i.preco })), preco: o.itens[0].preco, taxa, total: o.total, min: o.min, dia: d.dia, ini: d.ini, box, et: 'agendado', pag: d.pag || 'pix', busca: d.busca ? { end: d.end } : null, h: {}, obs: d.obs || '', gratis: !!d.gratis, orig: d.encaixe ? 'balcao' : 'app', novo: !d.encaixe };
    if (d.chegou) { a.et = 'recebido'; a.h.recebido = +agora() }
    E.ags.push(a); return a;
  }
  function remarcar(id, dia, ini, box) {
    const a = ag(id); if (a.et !== 'agendado' && a.et !== 'faltou') erro('A lavagem já começou, por isso não dá para remarcar.');
    const h = horarioDe(dia); if (!h) erro('Nesse dia o lava-jato está fechado.');
    if (ini + a.min > h.fe) erro('Não dá tempo de terminar antes de fechar.');
    const b = box && livre(box, dia, ini, a.min, a.id) ? box : boxLivre(dia, ini, a.min, a.id); if (!b) erro('Esse horário acabou de ser ocupado. Escolha outro.');
    a.dia = dia; a.ini = ini; a.box = b; a.et = 'agendado'; delete a.aviso; return a;
  }
  function cancelar(id) {
    const a = ag(id); if (!['agendado', 'recebido'].includes(a.et)) erro('A lavagem já começou, por isso não dá para cancelar pelo app.');
    a.et = 'cancelado'; if (a.gratis && a.cli) cliente(a.cli).gratis++; return a;
  }
  function faltou(id) { const a = ag(id); if (a.et !== 'agendado') erro('Só dá para marcar falta de quem ainda não chegou.'); a.et = 'faltou'; if (a.gratis && a.cli) cliente(a.cli).gratis++; return a }
  function avancar(id) {
    const a = ag(id), i = ETAPAS.indexOf(a.et); if (i < 0 || i === 5) return null;
    if (a.et === 'recebido') { const o = E.ags.find(b => b.dia === a.dia && b.box === a.box && b.id !== a.id && (b.et === 'lavando' || b.et === 'acabamento')); if (o) erro(`O box ${a.box} ainda está com ${o.modelo || 'outro carro'}. Termine esse carro ou troque o box.`) }
    a.et = ETAPAS[i + 1]; a.h[a.et] = +agora(); a.novo = false;
    return { a, selo: a.et === 'entregue' ? selo(a) : false };
  }
  function voltar(id) { const a = ag(id), i = ETAPAS.indexOf(a.et); if (i < 1 || i > 4) return null; delete a.h[a.et]; if (a.et === 'pronto') { delete a.avisado; delete a.caminho } a.et = ETAPAS[i - 1]; return a }
  function mudarBox(id, b) { const a = ag(id); if (!livre(b, a.dia, a.ini, a.min, a.id)) erro('O box ' + b + ' está ocupado nesse horário.'); a.box = b; return a }

  /* Toda mudança passa por aqui: guarda como estava, muda, grava e devolve como desfazer. */
  function fazer(f) {
    const antes = JSON.stringify(E); let r;
    try { r = f(E) } catch (e) { E = JSON.parse(antes); if (!e.simples) console.error(e); return { erro: e.simples ? e.message : 'Não deu certo. Tente de novo.' } }
    salvar(); return { r, desfazer: () => { E = JSON.parse(antes); salvar() } };
  }

  /* ---------- números ---------- */
  function resumo(n) {
    const H0 = hoje(), faixa = (de, ate) => E.ags.filter(a => a.dia > somaDia(H0, -de) && a.dia <= somaDia(H0, -ate));
    const conta = l => { const f = l.filter(a => a.et === 'entregue'); const v = f.reduce((s, a) => s + a.total, 0); return { lav: f.length, val: v, tic: f.length ? v / f.length : 0, fal: l.filter(a => a.et === 'faltou').length, f } };
    const at = conta(faixa(n, 0)), an = conta(faixa(n * 2, n).filter(a => a.dia !== somaDia(H0, -n) || a.ini + a.min <= min())), dias = [];
    for (let i = n - 1; i >= 0; i--) { const d = somaDia(H0, -i), f = at.f.filter(a => a.dia === d); dias.push({ dia: d, val: f.reduce((s, a) => s + a.total, 0), lav: f.length, fechado: !E.cfg.horario[data(d).getDay()].on }) }
    const grupo = k => { const m = {}; at.f.forEach(a => { const g = m[a[k]] = m[a[k]] || { k: a[k], n: 0, v: 0, nome: a.servNome }; g.n++; g.v += a.total }); return Object.values(m).sort((a, b) => b.v - a.v) };
    const hs = {}; at.f.forEach(a => { const x = piso(a.ini, 60); hs[x] = (hs[x] || 0) + 1 });
    return { at, an, dias, serv: grupo('serv'), pag: grupo('pag'), horas: hs };
  }
  const visitas = c => E.ags.filter(a => a.cli === c.id && a.et === 'entregue').sort((a, b) => b.dia.localeCompare(a.dia) || b.ini - a.ini);
  const soNum = s => String(s || '').replace(/\D/g, '');

  /* ---------- início ---------- */
  function abrir() {
    E = ler();
    if (!E || E.v !== 1) { semear(null); return }
    const h = E.cfg.horario[agora().getDay()], m = min();
    if (E.semeado !== iso(new Date()) || Date.now() - E.salvo > 108e5 || !h.on || m < h.ab || m > h.fe - 45) semear(E);
  }
  addEventListener('storage', e => { if (e.key === CHAVE && e.newValue) { try { E = JSON.parse(e.newValue); avisa() } catch (x) { } } });

  return {
    get e() { return E }, get cfg() { return E.cfg }, abrir, aoMudar: f => ouvintes.push(f), recomecar: tudo => { semear(tudo ? null : E); avisa() },
    agora, hoje, min, iso, data, somaDia, difDias, minDe, teto, piso, soNum,
    ag, cliente, servico, extra, horarioDe, doDia, noBox, fimPrevisto, passou, naoChegou, proximoNoBox, livre, boxLivre, vagas, orcar, resumo, visitas,
    fazer, agendar, remarcar, cancelar, faltou, avancar, voltar, mudarBox
  };
})();
