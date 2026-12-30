/* Visão da cliente: escolher, marcar, acompanhar. Sem senha e sem baixar nada. */
const C = {
  eu: () => E.clientes.find(c => c.id === E.eu) || null,
  gr: a => a.gr || a.id,
  visitas(cid) { const g = {}; E.ags.filter(a => a.cli === cid && (!E.cfg.sozinha || a.pro === E.cfg.sozinha)).forEach(a => (g[C.gr(a)] = g[C.gr(a)] || []).push(a)); return Object.values(g).map(l => l.sort((a, b) => a.ini - b.ini)).sort((a, b) => a[0].dia === b[0].dia ? a[0].ini - b[0].ini : a[0].dia < b[0].dia ? -1 : 1) },
  futura: v => v.some(a => R.VALE(a) && a.st !== "feito" && (a.dia > hoje() || (a.dia === hoje() && R.fim(a) > agora()))),
  total: l => l.reduce((t, s) => t + s.preco, 0),
  sel: s => (s.sel || []).map(i => R.serv(E, i)).filter(x => x && x.ativo && R.quemFaz(E, x.id).length),
  escolhe: s => C.sel(s).some(x => R.quemFaz(E, x.id).length > 1),
  passos: s => ["servico"].concat(C.escolhe(s) ? ["quem"] : [], "dia", "fim"),
  ROT: { servico: "Serviço", quem: "Profissional", dia: "Dia e hora", fim: "Confirmar" },
  hs(s, dia) {
    const k = [dia, s.sel, JSON.stringify(s.quem), s.fora].join("|"); if (C.memV !== E.seq + "|" + E.ags.length + E.bloqueios.length + E.dia + agora()) { C.mem = {}; C.memV = E.seq + "|" + E.ags.length + E.bloqueios.length + E.dia + agora() }
    return C.mem[k] || (C.mem[k] = R.horarios(E, C.sel(s).map(x => x.id), s.quem, dia, { fora: s.fora, semPausa: !E.cfg.encaixe, desde: dia === hoje() ? agora() + 40 : null }));
  },
  dias: () => Array.from({ length: 21 }, (_, i) => R.mais(hoje(), i)),
  prazo: v => (R.entre(hoje(), v[0].dia) * 1440 + v[0].ini - agora()) / 60 >= E.cfg.cancela,
  regra: () => "Dá para remarcar ou cancelar sem custo até " + pl(E.cfg.cancela, "hora", "horas") + " antes. Depois disso, fale com o salão.",
  sinal: tot => E.cfg.sinal.on && tot >= E.cfg.sinal.minimo ? Math.round(tot * E.cfg.sinal.pct / 100) : 0,
  abre() { const js = R.equipe(E).map(p => R.jornada(E, p.id, hoje())).filter(Boolean); if (!js.length) return "Fechado hoje"; const f = Math.max(...js.map(j => j.f)), i = Math.min(...js.map(j => j.i)); return agora() < i ? "Abre hoje às " + R.hm(i) : agora() < f ? "Aberto até " + R.hm(f) : "Fechado agora" },
  com: l => [...new Set(l.map(p => pri(R.pro(E, p.pro).nome)))].join(" e "),
  avisaDona(txt, a) { E.avisos.unshift({ id: novoId("v"), txt, ag: a || "", lido: false, hora: R.hm(agora()) }); E.avisos.length = Math.min(E.avisos.length, 30) }
};

function cartaoServ(x, s) {
  const on = (s.sel || []).includes(x.id);
  return '<article class="sv' + (on ? " on" : "") + '"><button class="sf" id="v-' + x.id + '" data-a="ver" data-s="' + x.id + '" aria-label="Ver ' + esc(x.nome) + '"><img src="' + esc(x.foto || "img/capa.webp") + '" alt="" loading="lazy"></button><div class="sd"><h3>' + esc(x.nome) + '</h3><p class="n">' + (x.ap ? '<small>a partir de</small> ' : "") + "<b>" + rs(x.preco) + '</b></p><p class="m n">' + tempo(R.soma(x.b)) + '</p></div><button class="mais" id="m-' + x.id + '" data-a="pega" data-s="' + x.id + '" aria-pressed="' + on + '" aria-label="' + (on ? "Tirar " : "Escolher ") + esc(x.nome) + '">' + ic(on ? "check" : "plus") + "</button></article>";
}
function listaServ(s) {
  const l = R.servicos(E), g = [...new Set(l.map(x => x.grupo))], cat = g.includes(s.cat) ? s.cat : "";
  return (g.length > 1 ? '<div class="chips" data-rol="cat" data-fixo role="group" aria-label="Tipo de serviço">' + [""].concat(g).map(x => '<button class="chip" data-a="cat" data-v="' + esc(x) + '" aria-pressed="' + (cat === x) + '">' + esc(x || "Todos") + "</button>").join("") + "</div>" : "") +
    '<div class="svs">' + l.filter(x => !cat || x.grupo === cat).map(x => cartaoServ(x, s)).join("") + "</div>";
}
function resumoVisita(v) {
  return v.map(a => '<div class="lv"><div class="gr"><b>' + esc(nomes(a)) + '</b><span class="m">' + R.hm(a.ini) + " às " + R.hm(R.fim(a)) + " com " + esc(pri(R.pro(E, a.pro).nome)) + "</span></div>" + ava(R.pro(E, a.pro).nome, "p1", R.pro(E, a.pro).foto) + "</div>").join("");
}
function etiqueta(v) {
  const a = v[0]; return a.st === "confirmado" ? '<span class="tg v">' + ic("check") + "Presença confirmada</span>" : a.st === "marcado" ? '<span class="tg w">Falta confirmar presença</span>' : a.st === "chegou" || a.st === "atendendo" ? '<span class="tg f">Você está no salão</span>' : a.st === "cancelado" ? '<span class="tg">Cancelado</span>' : a.st === "faltou" ? '<span class="tg q">Não compareceu</span>' : "";
}
const falaSinal = v => { const p = v.reduce((t, a) => t + (a.sinalPede || 0), 0), g = v.reduce((t, a) => t + (a.sinal || 0), 0); return g ? '<p class="m">Sinal de ' + rs(g) + " já pago, abate do total.</p>" : p ? '<p class="m">Sinal de ' + rs(p) + " ainda não pago.</p>" : "" };

const TC = {
  inicio(s) {
    const eu = C.eu(), vs = eu ? C.visitas(eu.id) : [], prox = vs.find(C.futura), ult = vs.filter(v => v.every(a => a.st === "feito") && v.flatMap(a => a.itens).every(i => { const x = R.serv(E, i.s); return x && x.ativo && R.quemFaz(E, x.id).length })).pop(), eq = R.equipe(E);
    return '<div class="capa"><img src="' + esc(E.cfg.capa || "img/capa.webp") + '" alt=""></div><div class="corpo"><div class="cab">' + marca("g") + '<div><h1>' + esc(E.cfg.nome) + '</h1><p class="m"><i class="dot' + (/^Ab/.test(C.abre()) ? "" : " off") + '"></i>' + C.abre() + "</p></div></div>" +
      (prox ? '<section class="prox"><div class="row"><span class="m">Seu próximo horário</span><span class="gr"></span>' + etiqueta(prox) + '</div><h2>' + Ma(diaCurto(prox[0].dia)) + ' às <span class="n">' + R.hm(prox[0].ini) + "</span></h2><p>" + esc(prox.map(nomes).join(" + ")) + " com " + esc(C.com(prox)) + '</p><div class="row bts">' + (prox[0].st === "marcado" ? '<button class="bt g" id="cf" data-a="confirma" data-g="' + C.gr(prox[0]) + '">' + ic("check") + "Vou sim</button>" : "") + '<button class="bt" id="vm" data-a="ir" data-v="meus">Ver ou mudar</button></div></section>' : "") +
      (ult && !(s.sel || []).length ? '<button class="rep" id="rep" data-a="repete" data-g="' + C.gr(ult[0]) + '">' + ic("repeat") + '<span class="gr"><b>Repetir o último</b><span class="m">' + esc(ult.map(nomes).join(" + ")) + " com " + esc(C.com(ult)) + '</span></span>' + ic("chevron-right") + "</button>" : "") +
      '<h2 class="tt">O que você quer fazer?</h2><p class="m tt2">Pode escolher mais de um.</p>' + listaServ(s) +
      (eq.length > 1 ? '<h2 class="tt">Quem atende</h2><div class="eq">' + eq.map(p => '<div>' + ava(p.nome, "e1", p.foto) + "<b>" + esc(pri(p.nome)) + '</b><span class="m">' + esc(p.funcao) + "</span></div>").join("") + "</div>" : '<h2 class="tt">Quem atende você</h2><div class="so1">' + ava(eq[0].nome, "e1", eq[0].foto) + "<div><b>" + esc(eq[0].nome) + '</b><span class="m">' + esc(eq[0].funcao) + "</span></div></div>") +
      '<h2 class="tt">Onde fica</h2><div class="cx1"><p>' + ic("map-pin") + "<span>" + esc(E.cfg.endereco) + "</span></p><p>" + ic("lock") + "<span>" + C.regra() + '</span></p><a class="bt" href="' + zap(E.cfg.tel, "Oi! Vim pelo aplicativo do " + E.cfg.nome + ".") + '" target="_blank" rel="noopener">' + ic("message-circle") + "Falar com o salão</a></div>" +
      '<footer class="fim">' + assina() + '<p class="m">Demonstração com dados fictícios.<br>As fotos são de banco de imagens.</p></footer></div>';
  },
  insp(s) {
    const l = R.servicos(E).filter(x => x.insp.length), g = [...new Set(l.map(x => x.grupo))];
    return '<div class="corpo liso"><h1>Inspirações</h1><p class="m">Gostou de uma? Mande junto com o pedido. São fotos de exemplo, o resultado muda de pessoa para pessoa.</p>' + g.map(k => '<h2 class="tt">' + esc(k) + '</h2><div class="ga">' + l.filter(x => x.grupo === k).flatMap(x => x.insp.map((f, i) => '<button id="in-' + x.id + i + '" data-a="foto" data-s="' + x.id + '" data-f="' + esc(f) + '" aria-label="Inspiração de ' + esc(x.nome) + '"><img src="' + esc(f) + '" alt="" loading="lazy"><span>' + esc(x.nome) + "</span></button>")).join("") + "</div>").join("") + "</div>";
  },
  meus(s) {
    const eu = C.eu(), vs = eu ? C.visitas(eu.id) : [], fut = vs.filter(C.futura), pas = vs.filter(v => !C.futura(v)).reverse(), esp = eu ? E.espera.filter(w => w.cli === eu.id && w.st === "esperando") : [], k = eu ? R.cartao(E, eu.id) : 0, F = E.cfg.fid;
    return '<div class="corpo liso"><h1>Meus horários</h1>' + (fut.length ? fut.map(v => '<section class="cx1 vis"><div class="row"><h2 class="gr">' + Ma(diaCurto(v[0].dia)) + " às " + R.hm(v[0].ini) + "</h2></div>" + etiqueta(v) + resumoVisita(v) + '<p class="n tot"><span>Total ' + (v.some(a => a.itens.some(i => i.ap)) ? "a partir de" : "") + "</span><b>" + rs(v.reduce((t, a) => t + R.valor(a), 0)) + "</b></p>" + falaSinal(v) +
      (["marcado", "confirmado"].includes(v[0].st) ? '<div class="bts row">' + (v[0].st === "marcado" ? '<button class="bt g" id="cm' + C.gr(v[0]) + '" data-a="confirma" data-g="' + C.gr(v[0]) + '">' + ic("check") + "Vou sim</button>" : "") + '<button class="bt" id="re' + C.gr(v[0]) + '" data-a="remarca" data-g="' + C.gr(v[0]) + '">Remarcar</button><button class="bt x d" id="ca' + C.gr(v[0]) + '" data-a="pcancela" data-g="' + C.gr(v[0]) + '">Cancelar</button></div><p class="m peq">' + C.regra() + "</p>" : "") + "</section>").join("") : '<div class="vz">' + ic("calendar") + "<p>Você não tem horário marcado.</p><button class=\"bt p\" data-a=\"ir\" data-v=\"inicio\">Marcar agora</button></div>") +
      (esp.length ? '<h2 class="tt">Lista de espera</h2>' + esp.map(w => '<div class="cx1 row"><div class="gr"><b>' + esc(w.servs.map(i => R.serv(E, i).nome).join(" + ")) + '</b><span class="m bl">' + Ma(diaCurto(w.dia)) + ", " + TURN[w.turno] + '. A gente chama se abrir.</span></div><button class="bt x d" data-a="saiEspera" data-w="' + w.id + '">Sair</button></div>').join("") : "") +
      (F.on && eu ? '<h2 class="tt">Cartão fidelidade</h2><section class="cx1 fid"><p>' + (k >= F.meta ? "<b>Completou!</b> Você ganhou " + esc(F.premio) + ". É só avisar no salão." : "A cada " + F.meta + " visitas, " + esc(F.premio) + ". <b>Faltam " + (F.meta - k) + ".</b>") + '</p><div class="cb" style="--c:' + Math.min(F.meta, 10) + '" role="img" aria-label="' + k + " de " + F.meta + ' visitas">' + Array.from({ length: F.meta }, (_, i) => '<i class="' + (i < k ? "on" : "") + '">' + (i < k ? ic("check") : i === F.meta - 1 ? ic("gift") : i + 1) + "</i>").join("") + "</div></section>" : "") +
      (pas.length ? '<h2 class="tt">Já aconteceram</h2><div class="cx1 hs">' + pas.slice(0, 8).map(v => '<div class="lv"><div class="gr"><b>' + esc(v.map(nomes).join(" + ")) + '</b><span class="m n">' + Ma(diaCurto(v[0].dia)) + " · " + esc(C.com(v)) + " · " + rs(v.reduce((t, a) => t + R.valor(a), 0)) + "</span></div>" + (v[0].st === "feito" ? '<button class="bt" data-a="repete" data-g="' + C.gr(v[0]) + '">Repetir</button>' : etiqueta(v)) + "</div>").join("") + "</div>" : "") + "</div>";
  },
  fluxo(s) {
    const ps = C.passos(s), p = ps.includes(s.passo) ? s.passo : (s.passo = "servico"), n = ps.indexOf(p), sel = C.sel(s), durT = sel.reduce((t, x) => t + R.soma(x.b), 0);
    const topo = '<div class="fx"><div class="row"><button class="bt x k" id="volta" data-a="voltaPasso" aria-label="Voltar">' + ic("chevron-left") + '</button><b class="gr">' + (s.fora ? "Remarcar" : "Marcar horário") + '</b><button class="bt x k" data-a="sair" aria-label="Sair">' + ic("x") + '</button></div><ol class="ps">' + ps.map((x, i) => '<li class="' + (i < n ? "ok" : i === n ? "at" : "") + '"' + (i === n ? ' aria-current="step"' : "") + ">" + C.ROT[x] + "</li>").join("") + "</ol></div>";
    let c = "";
    if (p === "servico") c = "<h1>Escolha o serviço</h1>" + '<p class="m">Pode somar mais de um.</p>' + listaServ(s);
    if (p === "quem") {
      const g = {}; sel.forEach(x => { const q = R.quemFaz(E, x.id); (g[q.map(y => y.id).join()] = g[q.map(y => y.id).join()] || { q, l: [] }).l.push(x) }); const gs = Object.values(g);
      c = "<h1>Com quem?</h1>" + gs.map(({ q, l }) => {
        const ids = l.map(x => x.id).join(), at = s.quem[l[0].id] || "";
        return '<h2 class="tt">' + (gs.length > 1 ? esc(l.map(x => x.nome).join(" e ")) : "Quem faz " + esc(l.map(x => x.nome.toLowerCase()).join(" e "))) + '</h2><div class="ops">' + (q.length > 1 ? '<button class="op" id="q-' + l[0].id + '-0" data-a="quem" data-s="' + ids + '" data-p="" aria-pressed="' + !at + '"><span class="av o1">' + ic("users") + '</span><span class="gr"><b>Tanto faz</b><span class="m">Mostra mais horários</span></span><i class="rd"></i></button>' : "") + q.map(y => q.length > 1 ? '<button class="op" id="q-' + l[0].id + y.id + '" data-a="quem" data-s="' + ids + '" data-p="' + y.id + '" aria-pressed="' + (at === y.id) + '">' + ava(y.nome, "o1", y.foto) + '<span class="gr"><b>' + esc(y.nome) + '</b><span class="m">' + esc(y.funcao) + '</span></span><i class="rd"></i></button>' : '<div class="op fx1">' + ava(y.nome, "o1", y.foto) + '<span class="gr"><b>' + esc(y.nome) + '</b><span class="m">' + esc(y.funcao) + "</span></span></div>").join("") + "</div>";
      }).join("");
    }
    if (p === "dia") {
      const ds = C.dias(), ab = ds.filter(d => R.equipe(E).some(x => R.jornada(E, x.id, d))); if (!s.dia || !ds.includes(s.dia)) s.dia = ds.find(d => C.hs(s, d).length) || ab[0];
      const h = C.hs(s, s.dia), pr = ds.find(d => d > s.dia && C.hs(s, d).length), T = [["Manhã", 0, 720], ["Tarde", 720, 1080], ["Noite", 1080, 1440]];
      c = "<h1>Que dia fica bom?</h1>" + '<p class="m">' + esc(sel.map(x => x.nome).join(" + ")) + " · " + tempo(durT) + '</p><div class="dias" data-rol="dias" data-fixo>' + ds.map(d => { const x = R.data(d), q = ab.includes(d) ? C.hs(s, d).length : -1; return '<button id="d' + d + '" data-a="dia" data-d="' + d + '" aria-pressed="' + (d === s.dia) + '" class="' + (q < 1 ? "sem" : "") + '"' + (q < 0 ? " disabled" : "") + "><span>" + (d === hoje() ? "hoje" : SEM[x.getDay()].slice(0, 3)) + "</span><b>" + x.getDate() + "</b><small>" + (q < 0 ? "fechado" : q ? "livre" : "cheio") + "</small></button>" }).join("") + "</div>" +
        (h.length ? T.map(([n2, a, z]) => { const l = h.filter(x => x.ini >= a && x.ini < z); return l.length ? '<h2 class="tt">' + n2 + '</h2><div class="hrs">' + l.map(x => '<button id="h' + x.ini + '" class="hr n" data-a="hora" data-h="' + x.ini + '" aria-pressed="' + (s.ini === x.ini) + '">' + R.hm(x.ini) + "</button>").join("") + "</div>" : "" }).join("") + (s.ini != null && h.find(x => x.ini === s.ini) ? '<div class="cx1 fica"><p class="m">Vai ficar assim</p>' + h.find(x => x.ini === s.ini).partes.map(q => '<div class="lv"><div class="gr"><b>' + esc(q.itens.map(i => i.nome).join(" + ")) + '</b><span class="m n">' + R.hm(q.ini) + " às " + R.hm(q.ini + R.durItens(q.itens)) + " com " + esc(pri(R.pro(E, q.pro).nome)) + "</span></div>" + ava(R.pro(E, q.pro).nome, "p1", R.pro(E, q.pro).foto) + "</div>").join("") + "</div>" : "")
          : '<div class="cx1 cheio"><b>' + Ma(diaLongo(s.dia)) + " está sem vaga para isso.</b>" + (pr ? '<p>O próximo horário livre é <b class="n">' + diaCurto(pr) + " às " + R.hm(C.hs(s, pr)[0].ini) + '</b>.</p><button class="bt" data-a="pula" data-d="' + pr + '" data-h="' + C.hs(s, pr)[0].ini + '">Quero esse</button>' : "") + (s.fora ? "" : '<p class="m">Ou entre na lista de espera. Se alguém desistir, o salão chama você no WhatsApp.</p><button class="bt" id="esp" data-a="pespera">' + ic("bell") + "Entrar na lista de espera</button>") + "</div>") +
        (h.length && !s.fora ? '<button class="lk" id="esp2" data-a="pespera">Nenhum horário serve? Entre na lista de espera deste dia.</button>' : "");
    }
    if (p === "fim") {
      const h = C.hs(s, s.dia).find(x => x.ini === s.ini), tot = C.totalFluxo(s), si = s.fora ? 0 : C.sinal(tot), f = s.form, quim = sel.some(x => x.b[1]);
      if (!h) { s.passo = "dia"; s.ini = null; return TC.fluxo(s) }
      const ins = [...new Set(sel.flatMap(x => x.insp))].slice(0, 6);
      c = "<h1>Tudo certo?</h1>" + '<section class="cx1"><h2>' + Ma(diaLongo(s.dia)) + ", às " + R.hm(s.ini) + "</h2>" + h.partes.map(q => '<div class="lv"><div class="gr"><b>' + esc(q.itens.map(i => i.nome).join(" + ")) + '</b><span class="m n">' + R.hm(q.ini) + " às " + R.hm(q.ini + R.durItens(q.itens)) + " com " + esc(pri(R.pro(E, q.pro).nome)) + "</span></div>" + ava(R.pro(E, q.pro).nome, "p1", R.pro(E, q.pro).foto) + "</div>").join("") + '<p class="n tot"><span>Total ' + (sel.some(x => x.ap) ? "a partir de" : "") + "</span><b>" + rs(tot) + "</b></p></section>" +
        (s.fora ? '<p class="m">O preço continua o que foi combinado quando você marcou.</p>' : '<label class="cp1">Seu nome<input class="in" id="f-nome" data-i="fnome" autocomplete="name" value="' + esc(f.nome) + '" placeholder="Nome e sobrenome"></label><label class="cp1">Seu WhatsApp<input class="in" id="f-tel" data-i="ftel" inputmode="tel" autocomplete="tel" value="' + esc(f.tel) + '" placeholder="(81) 90000-0000"></label>' + (s.erro ? '<p class="er" role="alert">' + esc(s.erro) + "</p>" : "") +
          '<div class="cp1"><span>Foto de referência <span class="m">(se quiser)</span></span>' + (f.foto ? '<div class="ref"><img src="' + esc(f.foto) + '" alt="Foto escolhida"><button class="bt" data-a="tiraFoto">Trocar ou tirar</button></div>' : '<div class="tiras" data-rol="tiras" data-fixo><button class="up" id="up" data-a="sobeFoto">' + ic("camera") + "Minha foto</button>" + ins.map(x => '<button data-a="usaFoto" data-f="' + esc(x) + '" aria-label="Usar esta inspiração"><img src="' + esc(x) + '" alt=""></button>').join("") + "</div>") + "</div>" +
          '<label class="cp1">' + (quim ? "Alergia a algum produto ou recado" : "Recado para o salão") + ' <span class="m">(se quiser)</span><textarea class="in" id="f-obs" data-i="fobs" rows="2" placeholder="' + (quim ? "Exemplo: coceira com amônia" : "Exemplo: vou chegar uns 5 minutos depois") + '">' + esc(f.obs) + "</textarea></label>") +
        '<div class="cx1 rg"><p>' + ic("lock") + "<span>" + C.regra() + "</span></p>" + (si ? "<p>" + ic("wallet") + "<span>Para segurar este horário, o salão pede um sinal de <b>" + rs(si) + "</b> por Pix. Ele abate do total e volta inteiro se você cancelar no prazo.</span></p>" : "") + "</div>";
    }
    return topo + '<div class="corpo liso passo">' + c + "</div>";
  },
  pronto(s) {
    const v = E.ags.filter(a => C.gr(a) === s.gr).sort((a, b) => a.ini - b.ini); if (!v.length) { s.tela = "inicio"; return TC.inicio(s) }
    const pede = v.reduce((t, a) => t + (a.sinalPede || 0) - (a.sinal || 0), 0);
    return '<div class="corpo liso pronto"><span class="okk">' + ic("check") + "</span><h1>" + (s.remarcou ? "Remarcado!" : "Horário marcado!") + "</h1><p>" + Ma(diaLongo(v[0].dia)) + ", às <b class=\"n\">" + R.hm(v[0].ini) + '</b></p><section class="cx1">' + resumoVisita(v) + "</section>" +
      (pede > 0 ? '<section class="cx1 pix"><h2>Falta o sinal de ' + rs(pede) + '</h2><p class="m">Aqui aparece o Pix do salão. Nesta demonstração, nada é cobrado.</p><button class="bt g" data-a="pagaSinal">Simular que paguei</button></section>' : "") +
      '<div class="bts col"><button class="bt" data-a="ics">' + ic("calendar-plus") + 'Pôr na agenda do celular</button><a class="bt" target="_blank" rel="noopener" href="' + zap(E.cfg.tel, "Oi! Marquei pelo aplicativo: " + v.map(nomes).join(" + ") + ", " + diaCurto(v[0].dia) + " às " + R.hm(v[0].ini) + ".") + '">' + ic("message-circle") + 'Avisar o salão no WhatsApp</a><button class="bt p" data-a="ir" data-v="meus">Ver meus horários</button></div></div>';
  }
};
const TURN = { manha: "de manhã", tarde: "à tarde", noite: "à noite", qualquer: "qualquer horário" };
C.totalFluxo = s => { if (s.fora) return E.ags.filter(a => s.fora.includes(a.id)).reduce((t, a) => t + R.valor(a), 0); return C.total(C.sel(s)) };

const FC = {
  ver(s, f) {
    const x = R.serv(E, f.s), on = (s.sel || []).includes(x.id), q = R.quemFaz(E, x.id);
    return folha(x.nome, '<img class="ft1" src="' + esc(x.foto || "img/capa.webp") + '" alt=""><p>' + esc(x.desc) + '</p><dl class="fx2"><div><dt>Preço</dt><dd class="n">' + preco(x) + "</dd></div><div><dt>Tempo</dt><dd>" + tempo(R.soma(x.b)) + (x.b[1] ? " (" + x.b[1] + " min de pausa)" : "") + "</dd></div><div><dt>Quem faz</dt><dd>" + esc(q.map(p => pri(p.nome)).join(" ou ")) + "</dd></div></dl>" +
      (x.insp.length ? '<h3 class="mt">Inspirações <span class="m">(fotos de exemplo)</span></h3><div class="tiras">' + x.insp.map(i => '<button data-a="foto" data-s="' + x.id + '" data-f="' + esc(i) + '" aria-label="Ver inspiração"><img src="' + esc(i) + '" alt=""></button>').join("") + "</div>" : ""),
      '<button class="bt ' + (on ? "" : "p") + ' gd" data-a="pega" data-s="' + x.id + '" data-fecha="1">' + (on ? "Tirar da escolha" : "Escolher") + "</button>");
  },
  foto(s, f) { const x = R.serv(E, f.s); return folha("Inspiração", '<img class="ft2" src="' + esc(f.f) + '" alt=""><p class="m">Foto de exemplo. O resultado depende do seu cabelo, unha ou rosto.</p>', '<button class="bt p gd" data-a="quero" data-s="' + x.id + '" data-f="' + esc(f.f) + '">Quero algo assim em ' + esc(x.nome.toLowerCase()) + "</button>") },
  cancela(s, f) {
    const v = E.ags.filter(a => C.gr(a) === f.g).sort((a, b) => a.ini - b.ini); if (!v.length) return "";
    return C.prazo(v) ? folha("Cancelar horário", "<p>" + Ma(diaLongo(v[0].dia)) + ", às " + R.hm(v[0].ini) + ": " + esc(v.map(nomes).join(" + ")) + ".</p><p>" + (v.some(a => a.sinal) ? "Está no prazo, então o sinal volta inteiro." : "Está no prazo, sem custo.") + "</p>", '<button class="bt gd" data-a="fecha">Manter</button><button class="bt gd d" data-a="cancela" data-g="' + f.g + '">Cancelar horário</button>')
      : folha("Falta pouco tempo", "<p>Seu horário é " + diaCurto(v[0].dia) + " às " + R.hm(v[0].ini) + ". Com menos de " + pl(E.cfg.cancela, "hora", "horas") + ", só o salão consegue cancelar ou remarcar.</p>", '<a class="bt p gd" target="_blank" rel="noopener" href="' + zap(E.cfg.tel, "Oi! Preciso falar sobre meu horário de " + diaCurto(v[0].dia) + " às " + R.hm(v[0].ini) + ".") + '">Falar no WhatsApp</a>');
  },
  espera(s, f) {
    const eu = s.form;
    return folha("Lista de espera", "<p>" + esc(C.sel(s).map(x => x.nome).join(" + ")) + ", " + diaLongo(s.dia) + '.</p><p class="lbq">Que horas serve?</p><div class="ops2">' + ["qualquer", "manha", "tarde", "noite"].map(t => '<button class="chip" id="t-' + t + '" data-a="turno" data-t="' + t + '" aria-pressed="' + (f.tu === t) + '">' + Ma(TURN[t]) + '</button>').join("") + '</div><label class="cp1">Seu nome<input class="in" id="f-nome" data-i="fnome" value="' + esc(eu.nome) + '"></label><label class="cp1">Seu WhatsApp<input class="in" id="f-tel" data-i="ftel" inputmode="tel" value="' + esc(eu.tel) + '"></label>' + (s.erro ? '<p class="er" role="alert">' + esc(s.erro) + "</p>" : ""), '<button class="bt p gd" data-a="entraEspera">Entrar na lista</button>');
  }
};

function telaCliente(s) {
  const t = s.tela, sel = C.sel(s), ps = C.passos(s), flu = t === "fluxo";
  let cta = "";
  if (t === "inicio" || (flu && s.passo === "servico")) cta = sel.length ? '<div class="cta"><div class="gr"><b>' + pl(sel.length, "serviço", "serviços") + '</b><span class="m n">' + tempo(sel.reduce((x, y) => x + R.soma(y.b), 0)) + " · " + (sel.some(x => x.ap) ? "a partir de " : "") + rs(C.total(sel)) + '</span></div><button class="bt mk" id="seg" data-a="segue">Continuar</button></div>' : "";
  else if (flu && s.passo === "quem") cta = '<div class="cta"><button class="bt mk gd" id="seg" data-a="segue">Escolher dia e hora</button></div>';
  else if (flu && s.passo === "dia") cta = C.hs(s, s.dia).some(x => x.ini === s.ini) ? '<div class="cta"><div class="gr"><b>' + Ma(diaCurto(s.dia)) + '</b><span class="m n">às ' + R.hm(s.ini) + '</span></div><button class="bt mk" id="seg" data-a="segue">Continuar</button></div>' : "";
  else if (flu) cta = '<div class="cta"><button class="bt mk gd" id="seg" data-a="marca">' + (s.fora ? "Confirmar novo horário" : "Marcar horário") + "</button></div>";
  const eu = C.eu(), pend = eu ? C.visitas(eu.id).filter(v => C.futura(v) && v[0].st === "marcado").length : 0;
  return '<div class="rola" data-rol="tela">' + TC[t](s) + "</div>" + cta + (flu ? "" : '<nav class="barra" aria-label="Menu">' + [["inicio", "house", "Início"], ["insp", "image", "Inspirações"], ["meus", "calendar", "Meus horários"]].map(([v, i, n]) => '<button id="b-' + v + '" data-a="ir" data-v="' + v + '"' + (t === v || (t === "pronto" && v === "meus") ? ' aria-current="page"' : "") + ">" + ic(i) + n + (v === "meus" && pend ? '<i class="bd">' + pend + "</i>" : "") + "</button>").join("") + "</nav>") + (s.folha ? FC[s.folha.t](s, s.folha) : "");
}

const limpaFluxo = s => { Object.assign(s, { sel: [], quem: {}, dia: "", ini: null, fora: null, erro: "", passo: "servico" }); const eu = C.eu(); s.form = { nome: eu ? eu.nome : "", tel: eu ? eu.tel : "", obs: "", foto: "" } };
const valida = s => { const f = s.form; if (f.nome.trim().length < 2) return "Escreva seu nome."; const n = soNum(f.tel).length; if (n < 10) return "O WhatsApp precisa ter DDD e número. Exemplo: (81) 90000-0000."; return "" };
function quemSou(s) { const f = s.form, t = soNum(f.tel); let c = E.clientes.find(x => soNum(x.tel) === t); if (!c) { c = { id: novoId("c"), nome: f.nome.trim(), tel: mascara(f.tel), pref: "", formula: "", alergia: "", obs: "", usados: 0 }; E.clientes.push(c) } E.eu = c.id; return c.id }

const AC = {
  fecha() { VC.fecha() },
  ir(d) { VC.s.tela = d.v; VC.s.folha = null; VC.pinta(true) },
  cat(d) { VC.s.cat = d.v; VC.pinta() },
  ver(d) { VC.abre({ t: "ver", s: d.s }) },
  foto(d) { VC.abre({ t: "foto", s: d.s, f: d.f }) },
  pega(d) { const s = VC.s, i = s.sel.indexOf(d.s); if (i < 0) s.sel.push(d.s); else s.sel.splice(i, 1); delete s.quem[d.s]; s.ini = null; if (d.fecha) VC.fecha(); else VC.pinta() },
  quero(d) { const s = VC.s; if (!s.sel.includes(d.s)) s.sel.push(d.s); s.form.foto = d.f; s.folha = null; s.tela = "fluxo"; s.passo = C.passos(s)[1]; s.ini = null; VC.pinta(true); VC.aviso("Foto guardada no seu pedido.") },
  segue() { const s = VC.s, ps = C.passos(s); if (s.tela !== "fluxo") { s.tela = "fluxo"; s.passo = "servico" } s.passo = ps[ps.indexOf(s.passo) + 1]; s.erro = ""; VC.pinta(true) },
  voltaPasso() { const s = VC.s, ps = C.passos(s), i = ps.indexOf(s.passo); if (s.fora && s.passo === "dia") { limpaFluxo(s); s.tela = "meus" } else if (i <= 1) s.tela = "inicio"; else s.passo = ps[i - 1]; VC.pinta(true) },
  sair() { const s = VC.s, r = s.fora; limpaFluxo(s); s.tela = r ? "meus" : "inicio"; VC.pinta(true) },
  quem(d) { d.s.split(",").forEach(x => { if (d.p) VC.s.quem[x] = d.p; else delete VC.s.quem[x] }); VC.s.ini = null; VC.s.dia = ""; VC.pinta() },
  dia(d) { VC.s.dia = d.d; VC.s.ini = null; VC.pinta() },
  hora(d) { VC.s.ini = +d.h; VC.pinta(); const f = $(".fica", VC.raiz); if (f) f.scrollIntoView({ block: "nearest", behavior: "smooth" }) },
  pula(d) { VC.s.dia = d.d; VC.s.ini = +d.h; VC.pinta(); const b = $("#d" + d.d); if (b) b.scrollIntoView({ inline: "center", block: "nearest" }) },
  fnome(v) { VC.s.form.nome = v }, fobs(v) { VC.s.form.obs = v }, ftel(v, el) { VC.s.form.tel = el.value = mascara(v) },
  sobeFoto() { pegaFoto(700, f => { VC.s.form.foto = f; VC.pinta() }, t => VC.aviso(t)) },
  usaFoto(d) { VC.s.form.foto = d.f; VC.pinta() }, tiraFoto() { VC.s.form.foto = ""; VC.pinta() },
  marca() {
    const s = VC.s, rem = s.fora; if (!rem) { s.erro = valida(s); if (s.erro) { VC.pinta(); const e = $(".er", VC.raiz); if (e) e.scrollIntoView({ block: "center" }); return } }
    const h = C.hs(s, s.dia).find(x => x.ini === s.ini); if (!h) { s.passo = "dia"; s.ini = null; VC.pinta(true); VC.aviso("Esse horário acabou de ser ocupado. Escolha outro."); return }
    let gr, txt;
    const ok = muda(VC, "", () => {
      const velhos = rem ? E.ags.filter(a => rem.includes(a.id)) : [], itv = velhos.flatMap(a => a.itens), cid = rem ? velhos[0].cli : quemSou(s), tot = C.totalFluxo(s), si = rem ? 0 : C.sinal(tot);
      gr = rem ? C.gr(velhos[0]) : novoId("g"); if (rem) E.ags = E.ags.filter(a => !rem.includes(a.id));
      const quim = C.sel(s).some(x => x.b[1]), obs = s.form.obs.trim();
      h.partes.forEach((p, i) => { p.itens.forEach(it => { const v = itv.find(x => x.s === it.s); if (v) { it.preco = v.preco; it.ap = v.ap; it.com = v.com; it.nome = v.nome } }); E.ags.push({ id: novoId("a"), gr, cli: cid, pro: p.pro, dia: s.dia, ini: p.ini, itens: p.itens, st: "marcado", obs: rem ? velhos[0].obs : i ? "" : obs, foto: rem ? velhos[0].foto : i ? "" : s.form.foto, sinal: rem && !i ? velhos.reduce((t, a) => t + (a.sinal || 0), 0) : 0, sinalPede: rem && !i ? velhos.reduce((t, a) => t + (a.sinalPede || 0), 0) : i ? 0 : si, orig: "app" }) });
      if (!rem && quim && obs) { const c = cliente(cid); if (!c.alergia) c.obs = (c.obs ? c.obs + " " : "") + "Informou ao marcar: " + obs }
      txt = pri(cliente(cid).nome) + (rem ? " remarcou para " : " marcou ") + diaCurto(s.dia) + " às " + R.hm(s.ini); C.avisaDona(txt, E.ags[E.ags.length - 1].id);
    });
    if (!ok) return; limpaFluxo(s); s.tela = "pronto"; s.gr = gr; s.remarcou = !!rem; VC.pinta(true); VD.pinta(); VD.aviso(txt, "Ver", () => AD.vaiAg(gr));
  },
  pagaSinal() { muda(VC, "", () => E.ags.filter(a => C.gr(a) === VC.s.gr).forEach(a => { a.sinal = a.sinalPede || 0 })); VC.aviso("Sinal registrado (de mentira). O salão já vê.") },
  confirma(d) { const v = E.ags.filter(a => C.gr(a) === d.g); muda(VC, "Presença confirmada. Até lá!", () => { v.forEach(a => { ag(a.id).st = "confirmado" }); C.avisaDona(pri(cliente(v[0].cli).nome) + " confirmou " + diaCurto(v[0].dia) + " às " + R.hm(v[0].ini), v[0].id) }) },
  pcancela(d) { VC.abre({ t: "cancela", g: d.g }) },
  cancela(d) { VC.s.folha = null; const v = E.ags.filter(a => C.gr(a) === d.g), txt = pri(cliente(v[0].cli).nome) + " cancelou " + diaCurto(v[0].dia) + " às " + R.hm(v[0].ini); muda(VC, "Horário cancelado.", () => { v.forEach(a => { ag(a.id).st = "cancelado" }); C.avisaDona(txt, v[0].id) }); VD.aviso(txt, "Ver", () => AD.vaiAg(d.g)) },
  remarca(d) { const s = VC.s, v = E.ags.filter(a => C.gr(a) === d.g).sort((a, b) => a.ini - b.ini); if (!C.prazo(v)) { VC.abre({ t: "cancela", g: d.g }); return } if (v.some(a => a.itens.some(i => { const x = R.serv(E, i.s); return !x || !x.ativo || !R.quemFaz(E, x.id).length }))) { VC.aviso("Este serviço saiu da lista. Fale com o salão para remarcar."); return } limpaFluxo(s); s.sel = v.flatMap(a => a.itens.map(i => i.s)); v.forEach(a => a.itens.forEach(i => { if (R.quemFaz(E, i.s).some(p => p.id === a.pro)) s.quem[i.s] = a.pro })); s.fora = v.map(a => a.id); s.tela = "fluxo"; s.passo = "dia"; VC.pinta(true) },
  repete(d) { const s = VC.s, v = E.ags.filter(a => C.gr(a) === d.g); limpaFluxo(s); v.forEach(a => a.itens.forEach(i => { const x = R.serv(E, i.s); if (x && x.ativo && R.quemFaz(E, x.id).length && !s.sel.includes(i.s)) { s.sel.push(i.s); if (R.quemFaz(E, i.s).some(p => p.id === a.pro)) s.quem[i.s] = a.pro } })); if (!s.sel.length) { VC.aviso("Este serviço não está mais na lista."); return } s.tela = "fluxo"; s.passo = "dia"; VC.pinta(true) },
  pespera() { VC.s.erro = ""; VC.abre({ t: "espera", tu: "qualquer" }) },
  turno(d) { VC.s.folha.tu = d.t; VC.pinta() },
  entraEspera() { const s = VC.s; s.erro = valida(s); if (s.erro) { VC.pinta(); return } const tu = s.folha.tu, nm = pri(s.form.nome); s.folha = null; muda(VC, "", () => { const cid = quemSou(s); E.espera.push({ id: novoId("w"), cli: cid, servs: s.sel.slice(), pro: s.quem[s.sel[0]] || "", dia: s.dia, turno: tu, st: "esperando" }); C.avisaDona(nm + " entrou na lista de espera de " + diaCurto(s.dia)) }); limpaFluxo(s); s.tela = "meus"; VC.pinta(true); VC.aviso("Você está na lista. Se abrir, o salão chama.") },
  saiEspera(d) { muda(VC, "Você saiu da lista.", () => { E.espera = E.espera.filter(w => w.id !== d.w) }) },
  ics() { const v = E.ags.filter(a => C.gr(a) === VC.s.gr).sort((a, b) => a.ini - b.ini), f = (d, m) => d.replace(/-/g, "") + "T" + R.hm(m).replace(":", "") + "00", u = v[v.length - 1]; baixa("horario-no-salao.ics", ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Rendelab//Salao//PT", "BEGIN:VEVENT", "UID:" + VC.s.gr + "@salao", "DTSTAMP:" + f(hoje(), agora()), "DTSTART:" + f(v[0].dia, v[0].ini), "DTEND:" + f(u.dia, R.fim(u)), "SUMMARY:" + v.map(nomes).join(" + ") + " (" + E.cfg.nome + ")", "LOCATION:" + E.cfg.endereco.replace(/,/g, "\\,"), "END:VEVENT", "END:VCALENDAR"].join("\r\n"), "text/calendar"); VC.aviso("Arquivo baixado. Abra para pôr na agenda.") }
};
