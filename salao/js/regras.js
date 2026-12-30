/* Regras da agenda. Só contas, sem tela: o mesmo arquivo roda no navegador e no teste.
   Horas são minutos do dia (600 = 10:00). Dias são texto "2026-12-30". */
const Regras = (() => {
  const VALE = a => a.st !== "cancelado" && a.st !== "faltou";
  const p2 = n => String(n).padStart(2, "0");
  const hm = m => p2(Math.floor(m / 60)) + ":" + p2(m % 60);
  const min = t => { const [h, m] = String(t || "").split(":").map(Number); return isNaN(h) ? NaN : h * 60 + (m || 0) };
  const iso = d => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
  const data = s => { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d, 12) };
  const mais = (s, n) => { const d = data(s); d.setDate(d.getDate() + n); return iso(d) };
  const entre = (a, b) => Math.round((data(b) - data(a)) / 864e5);
  const dow = s => data(s).getDay();
  const bate = (a, b, c, d) => a < d && c < b;

  /* ---------- tempo de um atendimento ---------- */
  const soma = b => b[0] + b[1] + b[2];
  const durItens = its => its.reduce((t, i) => t + soma(i.b), 0);
  const dur = a => durItens(a.itens);
  const fim = a => a.ini + dur(a);
  const valor = a => a.valor != null ? a.valor : a.itens.reduce((t, i) => t + i.preco, 0);
  /* cada serviço vira: mãos ocupadas, pausa da química, mãos ocupadas */
  function partes(ini, its) {
    const r = []; let t = ini;
    its.forEach(i => { [["mao", i.b[0]], ["pausa", i.b[1]], ["mao", i.b[2]]].forEach(([k, n]) => { if (n) { r.push({ k, i: t, f: t + n }); t += n } }) });
    return r;
  }
  const maos = (ini, its) => partes(ini, its).filter(p => p.k === "mao");

  /* ---------- quem trabalha e quando ---------- */
  const equipe = E => E.equipe.filter(p => p.ativo && (!E.cfg.sozinha || p.id === E.cfg.sozinha));
  const pro = (E, id) => E.equipe.find(p => p.id === id);
  const serv = (E, id) => E.servicos.find(s => s.id === id);
  const quemFaz = (E, sid) => equipe(E).filter(p => serv(E, sid).pros.includes(p.id));
  const servicos = E => E.servicos.filter(s => s.ativo && quemFaz(E, s.id).length);
  const jornada = (E, pid, dia) => { const p = pro(E, pid); return (p && p.horario[dow(dia)]) || null };
  const doDia = (E, dia, pid) => E.ags.filter(a => a.dia === dia && (!pid || a.pro === pid)).sort((a, b) => a.ini - b.ini);
  const nomeCli = (E, id) => (E.clientes.find(c => c.id === id) || { nome: "cliente" }).nome.split(" ")[0];
  /* o preço e a comissão ficam gravados aqui: mudar a tabela depois não mexe no que já foi marcado */
  const item = (E, sid, pid) => { const s = serv(E, sid), p = pro(E, pid); return { s: sid, nome: s.nome, preco: s.preco, ap: !!s.ap, b: s.b.slice(), com: p ? p.comissao : 0 } };

  /* ---------- cabe ou não cabe ---------- */
  function cabe(E, pid, dia, ini, its, fora) {
    const p = pro(E, pid), j = jornada(E, pid, dia), f = ini + durItens(its), n = p ? p.nome.split(" ")[0] : "";
    if (!j) return { ok: false, por: n + " não atende nesse dia." };
    if (ini < j.i || f > j.f) return { ok: false, por: n + " atende das " + hm(j.i) + " às " + hm(j.f) + ". Esse horário iria até " + hm(f) + "." };
    const m = maos(ini, its);
    if (j.af > j.ai && m.some(x => bate(x.i, x.f, j.ai, j.af))) return { ok: false, por: "Pega o almoço de " + n + ", das " + hm(j.ai) + " às " + hm(j.af) + "." };
    const b = E.bloqueios.find(b => b.pro === pid && b.dia === dia && bate(ini, f, b.ini, b.fim));
    if (b) return { ok: false, por: n + " está com o horário bloqueado das " + hm(b.ini) + " às " + hm(b.fim) + " (" + b.motivo.toLowerCase() + ")." };
    for (const a of doDia(E, dia, pid)) {
      if (!VALE(a) || (fora && fora.includes(a.id))) continue;
      const x = maos(a.ini, a.itens).find(y => m.some(z => bate(z.i, z.f, y.i, y.f)));
      if (x) return { ok: false, por: n + " já está com " + nomeCli(E, a.cli) + " das " + hm(x.i) + " às " + hm(x.f) + "." };
    }
    return { ok: true };
  }

  const ordens = l => l.length < 2 ? [l] : l.length > 3 ? [l] : l.flatMap((x, i) => ordens(l.filter((_, k) => k !== i)).map(r => [x].concat(r)));
  /* monta a visita inteira a partir de um horário, trocando de profissional só quando precisa */
  function monta(E, sids, quem, dia, ini, fora) {
    let melhor = null;
    const passo = (resto, t, feito) => {
      if (melhor && feito.length >= melhor.length) return;
      if (!resto.length) { melhor = feito; return }
      const s = resto[0], ult = feito[feito.length - 1];
      let ps = quem && quem[s] ? [quem[s]] : quemFaz(E, s).map(p => p.id);
      if (ult) ps = ps.slice().sort((a, b) => (b === ult.pro) - (a === ult.pro));
      ps.forEach(pid => {
        const it = item(E, s, pid);
        if (ult && ult.pro === pid) {
          const its = ult.itens.concat(it);
          if (cabe(E, pid, dia, ult.ini, its, fora).ok) passo(resto.slice(1), t + soma(it.b), feito.slice(0, -1).concat({ pro: pid, ini: ult.ini, itens: its }));
        } else if (cabe(E, pid, dia, t, [it], fora).ok) passo(resto.slice(1), t + soma(it.b), feito.concat({ pro: pid, ini: t, itens: [it] }));
      });
    };
    ordens(sids).forEach(o => { if (!melhor || melhor.length > 1) passo(o, ini, []) });
    return melhor;
  }
  const soDia = (E, dia) => Object.assign({}, E, { ags: E.ags.filter(a => a.dia === dia) });
  /* este pedaço cai dentro da pausa da química de outra cliente? */
  const naPausa = (E, dia, p) => E.ags.find(a => a.dia === dia && a.pro === p.pro && a.id !== p.id && VALE(a) && partes(a.ini, a.itens).some(x => x.k === "pausa" && maos(p.ini, p.itens).some(m => bate(m.i, m.f, x.i, x.f))));
  function horarios(E, sids, quem, dia, op) {
    op = op || {}; E = soDia(E, dia);
    const ps = [...new Set(sids.flatMap(s => quem && quem[s] ? [quem[s]] : quemFaz(E, s).map(p => p.id)))], tent = new Set();
    let a = 1440, z = 0;
    ps.forEach(pid => {
      const j = jornada(E, pid, dia); if (!j) return;
      a = Math.min(a, j.i); z = Math.max(z, j.f); tent.add(j.i); if (j.af > j.ai) tent.add(j.af);
      E.bloqueios.forEach(b => { if (b.pro === pid && b.dia === dia) tent.add(b.fim) });
      doDia(E, dia, pid).forEach(g => { if (VALE(g)) partes(g.ini, g.itens).forEach(p => { tent.add(p.f) }) });
    });
    for (let t = Math.ceil(a / 30) * 30; t < z; t += 30) tent.add(t);
    return [...tent].filter(t => t % 5 === 0 && (op.desde == null || t >= op.desde)).sort((x, y) => x - y)
      .map(t => { const m = monta(E, sids, quem, dia, t, op.fora); return m && { ini: t, partes: m } }).filter(h => h && (!op.semPausa || !h.partes.some(p => { const a = naPausa(E, dia, p); return a && !(op.fora && op.fora.includes(a.id)) })));
  }

  /* ---------- horários vagos ---------- */
  function vagos(E, pid, dia, desde) {
    const j = jornada(E, pid, dia); if (!j) return [];
    const oc = [], ags = doDia(E, dia, pid).filter(VALE);
    if (j.af > j.ai) oc.push([j.ai, j.af]);
    E.bloqueios.forEach(b => { if (b.pro === pid && b.dia === dia) oc.push([b.ini, b.fim]) });
    ags.forEach(a => maos(a.ini, a.itens).forEach(m => oc.push([m.i, m.f])));
    oc.sort((a, b) => a[0] - b[0]);
    const r = []; let t = Math.max(j.i, desde || 0);
    oc.concat([[j.f, j.f]]).forEach(([i, f]) => { if (Math.min(i, j.f) - t >= 30) r.push({ pro: pid, dia, i: t, f: Math.min(i, j.f) }); t = Math.max(t, f) });
    r.forEach(v => { const a = ags.find(a => partes(a.ini, a.itens).some(p => p.k === "pausa" && p.i <= v.i && p.f >= v.f)); if (a) v.pausa = a.id });
    return r;
  }
  const TURNO = { manha: [0, 720], tarde: [720, 1080], noite: [1080, 1440], qualquer: [0, 1440] };
  /* quem da lista de espera cabe neste buraco */
  function espera(E, v, desde) {
    return E.espera.filter(w => w.st === "esperando" && w.dia === v.dia && (!w.pro || w.pro === v.pro) && w.servs.every(s => serv(E, s) && serv(E, s).pros.includes(v.pro))).map(w => {
      const its = w.servs.map(s => item(E, s, v.pro)), [a, z] = TURNO[w.turno];
      for (let t = Math.max(v.i, a, desde || 0); t < Math.min(v.f, z); t += 5) if (cabe(E, v.pro, v.dia, t, its).ok) return { w, ini: t };
      return null;
    }).filter(Boolean);
  }

  /* ---------- hora de voltar, no ritmo de cada cliente ---------- */
  function voltas(E, hoje) {
    const r = [];
    const esperando = new Set(E.espera.filter(w => w.st === "esperando").map(w => w.cli));
    E.clientes.forEach(c => {
      if (esperando.has(c.id)) return;
      const ags = E.ags.filter(a => a.cli === c.id), fut = new Set(), por = {};
      ags.forEach(a => {
        if (a.st === "feito") a.itens.forEach(i => { (por[i.s] = por[i.s] || []).push(a) });
        else if (VALE(a) && a.dia >= hoje) a.itens.forEach(i => { const s = serv(E, i.s); fut.add(i.s); if (s) fut.add("g:" + s.grupo) });
      });
      let top = null;
      Object.keys(por).forEach(sid => {
        const s = serv(E, sid); if (!s || !s.ativo || !s.volta || !quemFaz(E, sid).length || fut.has(sid) || fut.has("g:" + s.grupo)) return;
        const l = por[sid].sort((a, b) => a.dia < b.dia ? -1 : 1), u = l[l.length - 1], v = l.slice(1).map((a, i) => entre(l[i].dia, a.dia)).filter(n => n > 2).sort((a, b) => a - b);
        const dela = v.length >= 2, cada = dela ? v[Math.floor(v.length / 2)] : s.volta, faz = entre(u.dia, hoje), at = faz - cada;
        if (at < -2 || at > 60) return;
        if (!top || at > top.at) top = { c, s, u, cada, dela, faz, at };
      });
      if (top) r.push(top);
    });
    return r.sort((a, b) => a.at - b.at);
  }

  /* ---------- números ---------- */
  function resumo(E, de, ate) {
    const ags = E.ags.filter(a => a.dia >= de && a.dia <= ate && (!E.cfg.sozinha || a.pro === E.cfg.sozinha)), ok = ags.filter(a => a.st === "feito"), fal = ags.filter(a => a.st === "faltou");
    const R = { fat: 0, n: ok.length, faltas: fal.length, perd: fal.reduce((t, a) => t + valor(a), 0), serv: {}, pros: {}, dias: {}, calor: {}, ab: 0, oc: 0 };
    ok.forEach(a => {
      const v = valor(a), tab = a.itens.reduce((t, i) => t + i.preco, 0) || 1; R.fat += v; R.dias[a.dia] = (R.dias[a.dia] || 0) + v;
      const P = R.pros[a.pro] = R.pros[a.pro] || { n: 0, fat: 0, com: 0 }; P.n++; P.fat += v;
      a.itens.forEach(i => { const q = v * i.preco / tab; P.com += q * i.com / 100; const S = R.serv[i.nome] = R.serv[i.nome] || { n: 0, fat: 0 }; S.n++; S.fat += q });
    });
    const maosPor = {}; ags.filter(VALE).forEach(a => (maosPor[a.dia + a.pro] = maosPor[a.dia + a.pro] || []).push(...maos(a.ini, a.itens)));
    for (let d = de; d <= ate; d = mais(d, 1)) equipe(E).forEach(p => {
      const j = jornada(E, p.id, d); if (!j) return; const m = maosPor[d + p.id] || [];
      for (let h = Math.floor(j.i / 60); h * 60 < j.f; h++) {
        const a = Math.max(h * 60, j.i), z = Math.min(h * 60 + 60, j.f), alm = Math.max(0, Math.min(z, j.af) - Math.max(a, j.ai)), ab = z - a - alm;
        if (ab < 30) continue;
        const oc = Math.min(ab, m.reduce((t, x) => t + Math.max(0, Math.min(z, x.f) - Math.max(a, x.i)), 0)), k = dow(d) + "-" + h, C = R.calor[k] = R.calor[k] || { ab: 0, oc: 0 };
        C.ab += ab; C.oc += oc; R.ab += ab; R.oc += oc;
      }
    });
    return R;
  }
  /* carimbos do cartão fidelidade */
  const cartao = (E, cid) => { const v = new Set(E.ags.filter(a => a.cli === cid && a.st === "feito").map(a => a.dia)).size, c = E.clientes.find(x => x.id === cid), meta = E.cfg.fid.meta; return Math.max(0, Math.min(meta, v - ((c && c.usados) || 0) * meta)) };

  return { VALE, hm, min, iso, data, mais, entre, dow, soma, durItens, dur, fim, valor, partes, maos, equipe, pro, serv, quemFaz, servicos, jornada, doDia, item, cabe, monta, horarios, naPausa, vagos, espera, voltas, resumo, cartao, TURNO };
})();
if (typeof module !== "undefined") module.exports = Regras;
