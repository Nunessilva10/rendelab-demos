/* App da oficina · modelo da Rendelab
   Duas visões com os mesmos dados: #cli (dono do carro) e #ofi (oficina).
   Links: ?vista=cliente · ?vista=dono · ?nome=Auto Center Silva&cor=B3261E */
(function () {
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
  const rs = n => "R$ " + Number(n || 0).toLocaleString("pt-BR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const mil = n => Math.round(n || 0).toLocaleString("pt-BR");
  const data = t => new Date(t).toLocaleDateString("pt-BR");
  const hora = t => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const plural = (n, s, p) => n + " " + (n === 1 ? s : p);
  const inteiro = t => parseInt(String(t || "").replace(/\D/g, ""), 10) || 0;
  const valor = t => { t = String(t == null ? "" : t).replace(/[^\d.,]/g, ""); if (t.includes(",")) t = t.replace(/\./g, "").replace(",", "."); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ""); return Math.max(0, parseFloat(t) || 0) };
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const mesmoDia = (a, b) => meioDia(a) === meioDia(b), ehHoje = t => mesmoDia(t, Date.now());
  const semana = t => new Date(t).toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
  const diaTxt = t => ehHoje(t) ? "Hoje" : meioDia(t) === meioDia(Date.now()) + DIA ? "Amanhã, " + ddmm(t) : semana(t).replace(/^./, c => c.toUpperCase()) + ", " + ddmm(t);
  const tempo = d => { d = Math.abs(Math.round(d)); return d >= 60 ? plural(Math.round(d / 30.44), "mês", "meses") : plural(d, "dia", "dias") };
  const ha = t => { const m = Math.max(0, Math.round((Date.now() - t) / MIN)); return m < 1 ? "agora" : m < 60 ? "há " + m + " min" : m < 1440 ? "há " + Math.floor(m / 60) + " h" : "há " + tempo(m / 1440) };

  /* ---------- dados ---------- */
  const q = new URLSearchParams(location.search);
  let S = BANCO.ler(); S = S && S.v === 2 && S.tabela && Array.isArray(S.carros) ? atualiza(S) : exemplos();
  if (q.get("nome")) S.oficina.nome = q.get("nome").trim().slice(0, 40);
  if (/^[0-9a-f]{6}$/i.test(q.get("cor") || "")) S.oficina.cor = "#" + q.get("cor");

  const carro = i => S.carros.find(c => c.id === i);
  const servs = i => S.servicos.filter(s => s.carro === i).sort((a, b) => b.data - a.data);
  const total = l => l.reduce((a, i) => a + (i.v || 0), 0);
  const nomes = l => l.map(i => i.n).join(", ");
  const doDono = c => S.carros.filter(x => x.dono === c.dono && x.tel === c.tel);
  const futuros = i => S.agenda.filter(a => a.carro === i && ["pedido", "confirmado", "sugerido", "chegou", "pronto"].includes(a.st) && a.dia >= meioDia(Date.now())).sort((a, b) => a.dia - b.dia || a.hora.localeCompare(b.hora));
  const ativo = i => futuros(i).find(a => a.st !== "pronto");
  /* Agenda: horário sugerido a um cliente também conta como ocupado */
  const ocupado = (dia, h, menos) => S.agenda.some(a => a.dia === dia && a.hora === h && a.st !== "cancelado" && a.id !== menos);
  const passou = (dia, h) => ehHoje(dia) && +h.slice(0, 2) * 60 + +h.slice(3) <= new Date().getHours() * 60 + new Date().getMinutes();
  const lotado = (dia, menos) => horasDo(dia).every(h => ocupado(dia, h, menos) || passou(dia, h));
  const diasOfi = () => (new Date().getDay() && !FERIADOS.includes(ddmm(Date.now())) ? [meioDia(Date.now())] : []).concat(proximosDias(7));
  /* A oficina desmarcou e o cliente ainda não viu */
  const desmarcados = i => S.agenda.filter(a => a.carro === i && a.st === "cancelado" && a.por === "ofi" && !a.viu && a.dia >= meioDia(Date.now()) - 7 * DIA);
  /* Orçamento aprovado que ainda não tem dia marcado */
  const semDia = o => o.st === "aprovado" && !futuros(o.carro).some(a => a.orc === o.id);
  const doOrc = (id, t) => { const o = id && S.orcs.find(x => x.id === id); return o && o.itens.find(i => i.sim && i.t === t) };
  const rotulo = (t, a) => t === "outro" ? (doOrc(a && a.orc, t) || TIPOS.outro).n : MOTIVOS[t];
  const preco = (t, orc) => (doOrc(orc, t) || S.tabela[t] || {}).v || 0;
  const kmDuvida = (c, k) => { const d = (Date.now() - (c.kmEm || Date.now())) / DIA, a = k - c.km; return a > Math.max(3000, (uso(c).v || 1500) * d / 30 * 3) ? "São " + mil(a) + " km a mais " + (d < 1 ? "em menos de um dia" : "em " + tempo(d)) + "." : "" };

  /* Leituras do painel: as que o cliente atualizou e as que a oficina conferiu em cada serviço */
  function leituras(c) {
    const l = (c.kms || []).map(k => ({ d: k.d, km: k.km, de: k.de })).concat(servs(c.id).map(s => ({ d: s.data, km: s.km, de: s.st === "ok" ? "ofi" : "cli", serv: s.id }))).filter(k => k.km > 0 && k.km <= c.km && k.d <= Date.now() + MIN).sort((a, b) => a.d - b.d || a.km - b.km);
    let max = 0; const r = l.filter(k => k.km >= max && (max = k.km)); return r.filter((k, i) => !r[i + 1] || !mesmoDia(k.d, r[i + 1].d));
  }
  /* Média de km por mês. Com duas leituras afastadas é a média real (últimos 6 meses). Antes disso, uma estimativa pela idade do carro. */
  function uso(c) {
    const l = leituras(c), u = l[l.length - 1], dez = n => Math.round(n / 10) * 10; if (!u) return { v: 0 };
    const b0 = l.find(k => u.d - k.d >= 30 * DIA && u.d - k.d <= 200 * DIA) || l.filter(k => u.d - k.d >= 14 * DIA).pop();
    if (b0) return { v: dez((u.km - b0.km) / ((u.d - b0.d) / MES)), real: true, desde: b0.d };
    const m = c.ano ? (Date.now() - new Date(c.ano, 6, 1)) / MES : 0; return { v: m > 6 ? dez(c.km / m) : 0 };
  }
  const anotaKm = (c, km, de) => { c.kms = c.kms || []; c.kms.push({ d: Date.now(), km, de }); c.km = km; c.kmEm = Date.now() };
  const mesAno = t => new Date(t).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  /* Quanto falta para cada item. Vale o que vencer primeiro: quilometragem ou tempo. */
  function estima(c) { return Math.round((c.km + uso(c).v * (Date.now() - (c.kmEm || Date.now())) / MES) / 10) * 10 }
  function saude(c) {
    const l = servs(c.id), media = uso(c).v, hojeKm = estima(c);
    return Object.keys(TIPOS).filter(t => S.tabela[t].m || S.tabela[t].km).map(t => {
      let u, item; for (const s of l) { item = s.itens.find(i => i.t === t); if (item) { u = s; break } }
      if (!u) return { t, st: "sem", f: -1 };
      const km = item.km, m = item.m || 1200, ate = u.data + m * MES, kmAte = km ? u.km + km : 0;
      const fk = km ? (c.km - u.km) / km : 0, ft = (Date.now() - u.data) / (ate - u.data), f = Math.max(fk, ft);
      const previsto = Math.min(ate, kmAte && media ? c.kmEm + (kmAte - c.km) / media * MES : ate), pelo = f < .85 && km && (hojeKm - u.km) / km >= .85;
      return { t, u, ate, kmAte, f, porKm: fk >= ft, falta: kmAte - c.km, dias: (ate - Date.now()) / DIA, previsto, pelo, st: f >= 1 ? "venc" : f >= .85 || pelo ? "perto" : "ok" };
    });
  }
  const falta = x => x.st === "sem" ? "Sem registro" : x.pelo ? "Perto, pelo seu uso" : x.porKm ? (x.falta < 0 ? "Passou " + mil(-x.falta) + " km" : "Faltam " + mil(x.falta) + " km") : x.dias < 0 ? "Venceu há " + tempo(x.dias) : (Math.round(x.dias) === 1 ? "Falta " : "Faltam ") + tempo(x.dias);
  const ROT = { ok: "Em dia", perto: "Perto", venc: "Vencido", sem: "Sem registro" }, COR = { ok: "v", perto: "w", venc: "q", sem: "" };
  const pior = c => saude(c).filter(x => x.st === "venc" || x.st === "perto").sort((a, b) => (b.st === "venc") - (a.st === "venc") || (a.st === "venc" ? b.f - a.f : a.previsto - b.previsto));   // vencido primeiro, depois o que chega antes
  const estado = c => { const p = pior(c); return p.length ? p[0].st : servs(c.id).length ? "ok" : "sem" };
  const parado = c => Math.floor((Date.now() - (c.kmEm || Date.now())) / DIA);   // dias sem atualizar a quilometragem
  /* Próximas visitas: junta no mesmo dia o que vence até 2.500 km depois, para o carro ir menos vezes à oficina */
  function visitas(c, n) {
    const m = uso(c).v || 1000, base = estima(c), agora = Date.now();
    const l = saude(c).filter(x => x.u).map(x => ({ t: x.t, km: x.st === "venc" ? base : Math.max(base, base + (x.previsto - agora) / MES * m), venc: x.st === "venc", passo: Math.min(S.tabela[x.t].km || 1e9, (S.tabela[x.t].m || 1200) * m) }));
    const r = []; while (r.length < n && l.length) {
      const km = Math.min(...l.map(x => x.km)), g = l.filter(x => x.km <= km + 2500);
      r.push({ km: Math.round(km / 100) * 100, d: agora + (km - base) / m * MES, ja: g.some(x => x.venc) || km <= base, t: g.map(x => x.t), v: g.reduce((a, x) => a + S.tabela[x.t].v, 0) });
      g.forEach(x => { x.km = km + Math.max(1000, x.passo); x.venc = false });
    } return r;
  }

  /* ---------- estado das telas ---------- */
  const rascunho = (car, x) => Object.assign({ car: car || "", modo: "feito", km: car && carro(car) ? String(estima(carro(car))) : "", kmOk: false, it: {}, gar: 90, obs: "", foto: "", orc: "", erro: "", mais: null, busca: "" }, x);
  const inicioU = () => ({ cli: { tela: "carro", car: "c1", folha: null, ag: { et: 1 }, filtro: "tudo", mes: -1, lista: false, sub: "serv", plano: "visitas", leit: -1 }, ofi: { tela: "hoje", folha: null, busca: "", filtro: "todos", car: "", aba: "esp", l: rascunho(), feito: "" } });
  let U = inicioU(), novo = "", vista = "duo";
  const P = {}; ["cli", "ofi"].forEach(v => { const r = $("#" + v); P[v] = { r, corpo: $(".corpo", r), nav: $(".nav", r), veu: $(".veu", r), folha: $(".folha", r), toast: $(".toast", r), chave: "" } });

  /* ---------- peças ---------- */
  const ic = (n, c) => '<svg class="i ' + (c || "") + '" viewBox="0 0 24 24" aria-hidden="true">' + ICONES[n] + "</svg>";
  const arg = (...x) => x.map((v, i) => "data-" + "xy"[i] + '="' + esc(v) + '"').join(" ");
  const b = (a, txt, cls, extra) => '<button type="button" class="' + (cls == null ? "bt" : cls) + '" data-a="' + a + '" ' + (extra || "") + ">" + txt + "</button>";
  const tag = (st, txt) => '<span class="tg ' + COR[st] + '">' + (txt || ROT[st]) + "</span>";
  const img = (f, cls, alt) => '<img class="' + (cls || "") + '" src="fotos/' + f + '.webp" alt="' + esc(alt || "") + '" loading="lazy">';
  const fcarro = (c, cls) => c.foto ? '<img class="fc ' + (cls || "") + '" src="' + esc(c.foto) + '" alt="' + esc(c.modelo) + '">' : '<span class="fc sf ' + (cls || "") + '">' + ic("camera") + "<small>Sem foto</small></span>";
  const fserv = (t, cls) => TIPOS[t] && TIPOS[t].foto ? img(TIPOS[t].foto, "fs " + (cls || ""), "") : '<span class="fs sf ' + (cls || "") + '">' + ic("wrench") + "</span>";
  const placa = c => '<span class="placa n">' + esc(c.placa) + "</span>";
  const logo = cls => '<span class="lg ' + (cls || "") + '">' + (S.oficina.logo ? '<img src="' + S.oficina.logo + '" alt="">' : esc((S.oficina.nome.trim()[0] || "O").toUpperCase())) + "</span>";
  const foto = (alvo, txt, cls, x) => '<label class="' + cls + '">' + ic("camera") + txt + '<input type="file" accept="image/*" data-foto="' + alvo + '" ' + (x || "") + "></label>";
  const seg = (a, sel, l, cls) => '<div class="sg ' + (cls || "") + '">' + l.map(o => b(a, o[1], "", arg(o[0]) + ' aria-pressed="' + (o[0] === sel) + '"')).join("") + "</div>";
  const erro = t => t ? '<p class="erro" role="alert">' + ic("circle-alert") + t + "</p>" : "";
  const vazio = (t, p) => '<div class="vz"><b>' + t + "</b><p>" + p + "</p></div>";
  const motivo = a => a.itens && a.itens.length > 1 ? a.itens.map(t => t === "outro" ? rotulo(t, a) : TIPOS[t].c).join(", ") : rotulo(a.t, a);
  const quem = (c, extra) => '<div class="quem">' + fcarro(c, "p") + '<div class="gr"><b class="el">' + esc(c.dono) + '</b><p class="m s el">' + esc(c.placa) + " · " + esc(c.modelo) + "</p></div>" + (extra || "") + "</div>";
  const fone = t => { const d = String(t || "").replace(/\D/g, ""); return d.length >= 10 && !/^\d\d90000/.test(d) ? "55" + d : "" };   // telefone de exemplo não abre conversa com ninguém
  const zapUrl = (tel, txt) => "https://wa.me/" + fone(tel) + "?text=" + encodeURIComponent(txt);
  const zap = (tel, txt, rot, cls, extra) => '<a class="' + (cls || "bt") + '" target="_blank" rel="noopener" href="' + esc(zapUrl(tel, txt)) + '" ' + (extra || "") + ">" + ic("message-circle") + (rot ? "<span>" + rot + "</span>" : "") + "</a>";
  const aviso = '<p class="aviso">' + ic("info") + "<span>Os prazos são exemplos. O certo é o que está no manual de cada carro.</span></p>";
  const assina = () => '<div class="fim"><a class="fp" href="https://rendelab.com" target="_blank" rel="noopener" aria-label="Feito pela Rendelab">Feito pela' + $("#marca-rendelab").innerHTML + '</a><p>Demonstração com dados fictícios</p></div>';
  function aberta() {
    const d = new Date(), w = d.getDay(), h = d.getHours(), fim = w === 6 ? 12 : 18;
    if (w && !FERIADOS.includes(ddmm(d)) && h >= 8 && h < fim) return ["on", "Aberta agora, até " + fim + "h"];
    const hojeAbre = w && !FERIADOS.includes(ddmm(d)) && h < 8, p = proximosDias(1)[0];
    return ["", "Fechada, abre " + (hojeAbre ? "hoje" : meioDia(p) === meioDia(Date.now()) + DIA ? "amanhã" : new Date(p).toLocaleDateString("pt-BR", { weekday: "long" }).split("-")[0]) + " às 8h"];
  }

  /* ---------- cliente ---------- */
  const topo = (t, c) => '<header class="topo">' + logo("p") + '<h1 class="gr">' + t + "</h1>" + b("abre", fcarro(c, "mini") + '<span class="el">' + esc(c.modelo.split(" ").slice(1).join(" ") || c.modelo) + "</span>" + ic("chevron-down"), "troca", arg("carros") + ' aria-label="Trocar de carro"') + "</header>";
  const linhaAg = a => ({ pedido: ["w", "Esperando a oficina"], confirmado: ["v", "Confirmado"], sugerido: ["w", "A oficina sugeriu"], chegou: ["f", "Na oficina"], pronto: ["v", "Pronto"] })[a.st];
  function cartaoAg(a) {
    const l = linhaAg(a), mexe = ["pedido", "confirmado", "sugerido"].includes(a.st);
    return '<section class="cx ag"><div class="row"><div class="gr"><b class="gd n">' + diaTxt(a.dia) + " às " + a.hora + '</b><p class="m s">' + esc(motivo(a)) + "</p></div>" + '<span class="tg ' + l[0] + '">' + l[1] + "</span></div>" +
      (a.st === "sugerido" ? '<p class="s">O horário que você pediu não deu. Esse serve?</p>' + b("aceita", ic("check") + "Aceitar este horário", "bt g l", arg(a.id)) : a.st === "pronto" ? '<p class="s">Pode vir buscar. O serviço já está no seu histórico.</p>' : a.st === "chegou" ? '<p class="s">Seu carro está com a oficina agora.</p>' : "") +
      (a.por === "ofi" && a.st === "confirmado" ? '<p class="s">A oficina marcou para você.</p>' : "") + (a.orc ? '<p class="s n">Orçamento aprovado, ' + rs((a.itens || [a.t]).reduce((t, x) => t + preco(x, a.orc), 0)) + ".</p>" : "") + (mexe ? '<div class="par">' + b("remarca", "Remarcar", "bt", arg(a.id)) + b("cancela", "Cancelar", "bt d", arg(a.id)) + "</div>" : "") + "</section>";
  }
  const cartaoFora = a => '<section class="cx ag fora"><div class="row"><span class="ico">' + ic("calendar-days") + '</span><div class="gr"><b>A oficina desmarcou seu horário</b><p class="s n">Era ' + diaTxt(a.dia).toLowerCase() + " às " + a.hora + ", " + esc(motivo(a).toLowerCase()) + ".</p></div></div>" + (a.mot ? "<p>“" + esc(a.mot) + "”</p>" : "") + '<div class="par">' + b("refaz", "Escolher outro dia", "bt g", arg(a.id)) + b("viu", "Entendi", "bt", arg(a.id)) + "</div></section>";
  const linhaItem = x => b("abre", fserv(x.t, "p") + '<span class="gr"><b>' + TIPOS[x.t].n + '</b><small class="n">' + falta(x) + "</small></span>" + (x.st === "sem" ? "" : tag(x.st)) + ic("chevron-right", "m"), "li", arg("item", x.t));

  const cli = {
    carro(u) {
      const c = carro(u.car), h = saude(c), p = pior(c), venc = p.filter(x => x.st === "venc"), st = estado(c), ab = aberta(), ag = futuros(c.id)[0], orc = S.orcs.find(o => o.carro === c.id && o.st === "enviado"), apr = S.orcs.find(o => o.carro === c.id && semDia(o));
      const prox = p[0] || h.filter(x => x.u).sort((a, z) => a.previsto - z.previsto)[0], resto = p.slice(1), ok = h.filter(x => x.st === "ok").sort((a, z) => z.f - a.f), sem = h.filter(x => x.st === "sem");
      const fala = {
        venc: ["triangle-alert", "Seu carro precisa de cuidado", venc.length === 1 ? TIPOS[venc[0].t].n + ": passou do prazo" : venc.length + " itens passaram do prazo"],
        perto: ["circle-check", "Seu carro está bem", p.length === 1 ? "Só um item está chegando na hora" : p.length + " itens estão chegando na hora"],
        ok: ["circle-check", "Seu carro está em dia", "Nada para fazer agora"],
        sem: ["info", "Ainda não sabemos como ele está", "O primeiro serviço na oficina começa o histórico"]
      }[st];
      return '<div class="capa"><img src="' + esc(S.oficina.capa || "fotos/capa.webp") + '" alt="Oficina com mecânicos trabalhando"></div><div class="sobre"><div class="casa">' + logo("g") + '<div class="gr"><h1 class="el">' + esc(S.oficina.nome || "Sua oficina") + '</h1><p class="s m st0 ' + ab[0] + '"><span class="el">' + ab[1] + "</span></p></div>" + zap(S.oficina.tel, "Oi! Sou " + c.dono + ", do " + c.modelo + ", placa " + c.placa + ".", "Falar", "bt", 'aria-label="Falar com a oficina no WhatsApp"') + "</div>" +
        '<section class="meu">' + b("abre", fcarro(c, "m1"), "ft", arg("fotocarro") + ' aria-label="Ver ou trocar a foto do carro"') + '<div class="gr"><b class="gd el">' + esc(c.modelo) + '</b><p class="s m">' + esc(c.ano) + " · " + placa(c) + "</p>" + b("abre", ic("gauge") + '<span class="n">' + mil(c.km) + " km</span><u>Atualizar</u>", "km", arg("km")) + "</div>" + (doDono(c).length > 1 ? b("abre", ic("repeat"), "bt k", arg("carros") + ' aria-label="Trocar de carro"') : "") + "</section>" +
        '<section class="resp ' + st + '" role="status">' + ic(fala[0]) + "<div><h2>" + fala[1] + "</h2><p>" + fala[2] + "</p></div></section>" +
        desmarcados(c.id).map(cartaoFora).join("") + (apr ? b("abre", '<span class="ico">' + ic("calendar-days") + '</span><span class="gr"><b>Falta marcar o dia</b><small class="n">Orçamento aprovado, ' + rs(total(apr.itens.filter(i => i.sim))) + "</small></span>" + ic("chevron-right"), "li cx av", arg("aprovado", apr.id)) : "") +
        (parado(c) > 30 ? b("abre", '<span class="ico">' + ic("gauge") + '</span><span class="gr"><b>Quantos km ele tem hoje?</b><small class="n">Faz ' + tempo(parado(c)) + " sem atualizar. Deve estar perto de " + mil(estima(c)) + ".</small></span>" + ic("chevron-right"), "li cx av", arg("km")) : "") +
        (prox ? '<section class="cx prox"><div class="row"><div class="gr"><p class="s m">Próxima manutenção</p><h3>' + TIPOS[prox.t].n + '</h3><p class="n"><b class="t-' + prox.st + '">' + falta(prox) + '</b></p><p class="s m n">' + (prox.st === "venc" ? "Era até " : "Fazer até ") + (prox.kmAte ? mil(prox.kmAte) + " km ou " : "") + data(prox.ate) + "</p>" + (prox.st !== "venc" && prox.porKm !== undefined && prox.previsto < prox.ate - 5 * DIA ? '<p class="s">Pelo seu uso: ' + mesAno(prox.previsto) + "</p>" : "") + "</div>" + b("abre", fserv(prox.t, "g"), "ft", arg("item", prox.t) + ' aria-label="Saber mais sobre ' + TIPOS[prox.t].n + '"') + '</div><div class="bar ' + prox.st + '"><i style="width:' + Math.min(100, Math.max(5, prox.f * 100)) + '%"></i></div>' + (ag ? "" : b("marcar", ic("calendar-days") + "Marcar horário", "bt g l", arg(MOTIVOS[prox.t] ? prox.t : "motor"))) + "</section>" : b("marcar", ic("calendar-days") + "Marcar a primeira visita", "bt g l", arg("motor"))) +
        (ag ? "<h2>" + (futuros(c.id).length > 1 ? "Seus horários" : "Seu horário") + "</h2>" + futuros(c.id).map(cartaoAg).join("") : "") +
        (orc ? b("abre", '<span class="ico">' + ic("hand-coins") + '</span><span class="gr"><b>Orçamento de ' + rs(total(orc.itens)) + "</b><small>Escolha o que você aprova</small></span>" + ic("chevron-right"), "li cx av", arg("orc", orc.id)) : "") +
        (resto.length ? '<h2>Também está na hora</h2><div class="cx ls">' + resto.map(linhaItem).join("") + "</div>" : "") +
        b("ir", '<span class="ico az">' + ic("list") + '</span><span class="gr"><b>Plano completo do carro</b><small>' + (ok.length ? ok.length + " em dia" : "Nada em dia") + (sem.length ? ", " + sem.length + " sem registro" : "") + "</small></span>" + ic("chevron-right"), "li cx", arg("plano")) + aviso + assina() + "</div>";
    },
    plano(u) {
      const c = carro(u.car), U2 = uso(c), h = saude(c), ord = (a, z) => a.previsto - z.previsto, g = [["venc", "Vencidos"], ["perto", "Perto"], ["ok", "Em dia"], ["sem", "Sem registro"]].map(k => [k[1], h.filter(x => x.st === k[0]).sort(k[0] === "sem" ? () => 0 : ord), k[0]]).filter(k => k[1].length), v = visitas(c, 5);
      const linha = x => b("abre", fserv(x.t, "p") + '<span class="gr"><b>' + TIPOS[x.t].n + '</b><small class="n">' + (x.u ? "Feito em " + data(x.u.data) + ", " + mil(x.u.km) + " km" : "Nunca anotado") + "</small>" + (x.u ? '<small class="n t-' + x.st + '"><b>' + falta(x) + "</b>" + (x.st === "venc" ? "" : ", " + mesAno(x.previsto)) + '</small><span class="bar ' + x.st + '"><i style="width:' + Math.min(100, Math.max(4, x.f * 100)) + '%"></i></span>' : "") + "</span>" + ic("chevron-right", "m"), "li pl", arg("item", x.t));
      const vis = v.length ? '<ol class="tl vis">' + v.map((x, i) => '<li><div class="cx pd vi"><div class="row"><div class="gr"><b class="gd">' + (x.ja ? "Agora" : mesAno(x.d).replace(/^./, k => k.toUpperCase())) + '</b><p class="s m n">' + (x.ja ? "Já está na hora" : "Perto dos " + mil(x.km) + " km") + '</p></div><div class="vv"><b class="n">' + rs(x.v) + '</b><small class="m">aproximado</small></div></div><ul class="its">' + x.t.map(t => "<li>" + ic("check") + TIPOS[t].n + "</li>").join("") + "</ul>" + (i === 0 && !ativo(c.id) ? b("marcar", ic("calendar-days") + "Marcar esta visita", "bt g l", arg(x.t[0], x.t.join(","))) : i === 0 ? '<p class="s m">Você já tem horário marcado.</p>' : "") + "</div></li>").join("") + '</ol><p class="aviso">' + ic("info") + "<span>O app junta no mesmo dia o que vence perto, para você ir menos vezes. Datas pelo seu uso e valores da tabela da oficina, que podem mudar.</span></p>" : vazio("Ainda não dá para montar o plano", "Anote o que já foi feito no carro, ou espere o primeiro serviço na oficina.");
      return topo("Plano", c) + '<div class="pg">' + b("subir", '<span class="ico az">' + ic("gauge") + '</span><span class="gr"><b class="n">' + (U2.v ? "Você roda uns " + mil(U2.v) + " km por mês" : "Sem média de uso ainda") + '</b><small class="n">' + (U2.real ? "Média real, pelas suas atualizações" : U2.v ? "Estimado pela idade do carro. Atualize os km para acertar" : "Atualize os km de vez em quando para o app calcular") + "</small></span>" + ic("chevron-right"), "li cx", arg("km")) +
        seg("fplano", u.plano, [["visitas", "Próximas visitas"], ["itens", "Todos os itens"]], "t") + (u.plano === "itens" ? g.map(k => "<h2>" + k[0] + ' <span class="m n">' + k[1].length + '</span></h2><div class="cx ls">' + k[1].map(linha).join("") + "</div>").join("") + aviso : vis) + assina() + "</div>";
    },
    hist(u) {
      const c0 = carro(u.car), corpo = u.sub === "gastos" ? this.gastos(u) : u.sub === "km" ? this.km(u) : this.servicos(u);
      return topo("Histórico", c0) + '<div class="pg">' + seg("subir", u.sub, [["serv", "Serviços"], ["km", "Km"], ["gastos", "Gastos"]], "t") + corpo + assina() + "</div>";
    },
    km(u) {
      const c = carro(u.car), l = leituras(c), U2 = uso(c), ano = Date.now() - 366 * DIA; let g = l.filter(k => k.d >= ano); if (g.length < 2) g = l;
      const n = g.length, sel = u.leit >= 0 && u.leit < n ? u.leit : n - 1, k0 = g[0], k1 = g[n - 1], X = k => (k.d - k0.d) / Math.max(1, k1.d - k0.d) * 100, Y = k => 100 - (k.km - k0.km) / Math.max(1, k1.km - k0.km) * 100;
      const graf = n > 1 ? '<p class="sel n"><b>' + mil(g[sel].km) + " km</b> em " + data(g[sel].d) + '</p><div class="gl"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="ar" d="M' + g.map(k => X(k).toFixed(2) + " " + Y(k).toFixed(2)).join("L") + 'L100 100L0 100Z"/><path class="ln" d="M' + g.map(k => X(k).toFixed(2) + " " + Y(k).toFixed(2)).join("L") + '"/></svg>' + g.map((k, i) => b("leit", "<i></i>", "", arg(i) + ' style="left:' + X(k).toFixed(2) + "%;top:" + Y(k).toFixed(2) + '%" aria-pressed="' + (i === sel) + '" aria-label="' + mil(k.km) + " km em " + data(k.d) + '"')).join("") + '</div><div class="row s m n"><span class="gr">' + mesAno(k0.d) + "</span><span>" + mesAno(k1.d) + "</span></div>" : '<p class="s m">Com a próxima atualização aparece aqui o gráfico do uso do carro.</p>';
      return '<section class="cx pd"><div class="row"><div class="gr"><p class="s m">No painel</p><p class="num n">' + mil(c.km) + ' km</p><p class="s m n">Atualizado ' + (ehHoje(c.kmEm) ? "hoje" : "há " + tempo(parado(c) || 1)) + "</p></div>" + b("abre", ic("gauge") + "Atualizar", "bt g", arg("km")) + '</div></section><section class="cx pd"><h2 class="n">' + (U2.v ? "Uns " + mil(U2.v) + " km por mês" : "Sem média ainda") + '</h2><p class="s m">' + (U2.real ? "Média desde " + mesAno(U2.desde) + ". É com ela que o app prevê as datas das manutenções." : U2.v ? "Estimado pela idade do carro. Vira média real depois de duas atualizações com pelo menos 14 dias entre elas." : "O app calcula depois de duas atualizações com pelo menos 14 dias entre elas.") + "</p>" + graf + '</section><h2>Atualizações</h2><div class="cx ls">' + l.slice().reverse().map((k, i, a) => '<div class="li"><span class="gr"><b class="n">' + mil(k.km) + ' km</b><small class="n">' + data(k.d) + (a[i + 1] && k.km > a[i + 1].km ? ", mais " + mil(k.km - a[i + 1].km) + " km" : "") + "</small></span>" + (k.de === "ofi" ? '<span class="tg f">' + ic("badge-check") + "Oficina</span>" : k.serv ? '<span class="tg">Anotação</span>' : i === 0 && a.length > 1 ? b("tirakm", "Apagar", "bt x d", arg(k.d)) : '<span class="tg">Você</span>') + "</div>").join("") + "</div>";
    },
    servicos(u) {
      const c = carro(u.car), l = servs(c.id), of = l.filter(s => s.st === "ok"), me = l.filter(s => s.st !== "ok"), ver = u.filtro === "ok" ? of : u.filtro === "meu" ? me : l; let ano = "";
      return '<div class="par">' + b("abre", ic("badge-check") + "Mostrar na venda", "bt g", arg("venda")) + b("abre", ic("pencil") + "Anotar serviço", "bt", arg("anotar")) + "</div>" +
        (l.length ? seg("fhist", u.filtro, [["tudo", "Tudo " + l.length], ["ok", "Da oficina " + of.length], ["meu", "Anotei " + me.length]], "t") : "") +
        (ver.length ? '<ol class="tl">' + ver.map(s => { const a = new Date(s.data).getFullYear(), t = a !== ano ? '<li class="ano n">' + (ano = a) + "</li>" : ""; return t + '<li class="' + s.st + '">' + cartaoS(s) + "</li>" }).join("") + "</ol>" : vazio(l.length ? "Nada por aqui" : "Nenhum serviço ainda", l.length ? "Mude o filtro acima para ver os outros." : "Quando a oficina concluir um serviço, ele aparece aqui confirmado."));
    },
    gastos(u) {
      const c = carro(u.car), l = servs(c.id), hj = new Date(), ms = [];
      for (let i = 11; i >= 0; i--) { const d = new Date(hj.getFullYear(), hj.getMonth() - i, 1); ms.push({ d, v: l.filter(s => { const x = new Date(s.data); return x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear() }).reduce((a, s) => a + total(s.itens), 0) }) }
      let im = u.mes; if (im < 0) { im = 11; while (im > 0 && !ms[im].v) im-- } const soma = ms.reduce((a, m) => a + m.v, 0), max = Math.max(1, ...ms.map(m => m.v)), sel = ms[im], cat = {}, nm = d => d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
      l.filter(s => s.data >= ms[0].d.getTime()).forEach(s => s.itens.forEach(i => { const n = TIPOS[i.t].c; cat[n] = (cat[n] || 0) + i.v }));
      const cs = Object.entries(cat).filter(x => x[1]).sort((a, z) => z[1] - a[1]), mc = cs.length ? cs[0][1] : 1;
      return '<section class="cx pd"><p class="s m">Últimos 12 meses</p><p class="num n">' + rs(soma) + '</p><p class="s m n">Média de ' + rs(Math.round(soma / 12)) + " por mês</p></section>" +
        '<section class="cx pd"><div class="row"><h2 class="gr">Por mês</h2>' + seg("glista", u.lista ? "1" : "", [["", "Gráfico"], ["1", "Lista"]]) + "</div>" +
        (u.lista ? '<div class="tab">' + ms.slice().reverse().map(m => "<p><span>" + nm(m.d) + '</span><b class="n">' + (m.v ? rs(m.v) : "sem gasto") + "</b></p>").join("") + "</div>" :
          '<p class="sel n"><b>' + (sel.v ? rs(sel.v) : "Sem gasto") + "</b> em " + nm(sel.d) + '</p><div class="graf">' + ms.map((m, i) => b("mes", '<i style="height:' + (m.v ? Math.max(3, m.v / max * 100) : 0) + '%"></i><small>' + m.d.toLocaleDateString("pt-BR", { month: "short" }).slice(0, 3) + "</small>", "", arg(i) + ' aria-pressed="' + (i === im) + '" aria-label="' + nm(m.d) + ": " + rs(m.v) + '"')).join("") + "</div>") + "</section>" +
        (cs.length ? '<section class="cx pd"><h2>Com o que foi</h2>' + cs.map(x => '<div class="hb"><span>' + x[0] + '</span><span class="tr"><i style="width:' + x[1] / mc * 100 + '%"></i></span><b class="n">' + rs(x[1]) + "</b></div>").join("") + "</section>" : "") + '<p class="aviso">' + ic("info") + "<span>Soma o que a oficina confirmou e o que você anotou.</span></p>";
    },
    agendar(u) {
      const c = carro(u.car), g = u.ag, l = futuros(c.id).filter(a => a.id !== g.rem), fora = g.et === 1 ? desmarcados(c.id).map(cartaoFora).join("") : "";
      if (l.length && !g.novo && !g.rem) return topo("Agendar", c) + '<div class="pg">' + fora + "<h2>" + (l.length > 1 ? "Seus horários" : "Seu horário") + "</h2>" + l.map(cartaoAg).join("") + b("outroag", ic("plus") + "Marcar outro horário", "bt l") + assina() + "</div>";
      const nomesE = ["Serviço", "Dia", "Horário"], ocup = h => ocupado(g.dia, h, g.rem);
      const passos = '<ol class="passos">' + nomesE.map((n, i) => '<li class="' + (g.et > i + 1 ? "feito" : g.et === i + 1 ? "agora" : "") + '">' + b("passo", '<span class="n">' + (g.et > i + 1 ? ic("check") : i + 1) + "</span>" + n, "", arg(i + 1) + (g.et <= i + 1 ? " disabled" : "") + (g.et === i + 1 ? ' aria-current="step"' : "")) + "</li>").join("") + "</ol>";
      const it = g.itens || (g.itens = []), pr = {}, ja = {}, mais = OUTROS.filter(t => t !== "outro" || it.includes(t)), soma = it.reduce((a, t) => a + preco(t, g.orc), 0);
      pior(c).forEach(x => { pr[x.t] = x.st }); l.forEach(a => (a.itens || [a.t]).forEach(t => { ja[t] = 1 }));   // o que está na hora e o que já tem horário
      const marca = (t, cls, dentro) => b("agt", dentro, cls, arg(t) + ' aria-pressed="' + it.includes(t) + '"' + (ja[t] ? " disabled" : ""));
      const vis = mais.filter(t => g.todos || pr[t] || it.includes(t));
      const corpo = g.et === 1 ? '<div><h2>O que o carro precisa?</h2><p class="s m">Pode marcar mais de um. Fica tudo na mesma ida.</p></div><div class="gs">' + COMUNS.map(t => marca(t, "gf", fserv(t) + "<b>" + MOTIVOS[t] + (ja[t] ? '<small class="m">Já tem horário</small>' : "") + "</b>" + (pr[t] && !ja[t] ? tag(pr[t]) : "") + '<span class="ck">' + ic("check") + "</span>")).join("") + '</div><div class="chs">' + vis.map(t => marca(t, "ch", esc(rotulo(t, g)) + (ja[t] ? ", já tem horário" : ""))).join("") + (vis.length < mais.length ? b("agmais", ic("plus") + "Mais serviços", "ch mais") : "") + '</div><p class="s m">Não sabe o que é? Marque Revisão geral e conte o que está sentindo no último passo.</p>'
        : g.et === 2 ? '<h2>Que dia fica bom?</h2><div class="dias">' + proximosDias(8).map(d => b("agd", "<small>" + semana(d) + '</small><b class="n">' + new Date(d).getDate() + "</b><small>" + (lotado(d, g.rem) ? "lotado" : new Date(d).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")) + "</small>", "dd", arg(d) + ' aria-pressed="' + (g.dia === d) + '"' + (lotado(d, g.rem) ? " disabled" : ""))).join("") + "</div>"
          : g.et === 3 ? "<h2>Que horas? <span class=\"m\">" + diaTxt(g.dia) + '</span></h2><div class="horas n">' + horasDo(g.dia).map(h => b("agh", h + (ocup(h) ? "<small>ocupado</small>" : ""), "bt", arg(h) + (ocup(h) ? " disabled" : ""))).join("") + "</div>"
            : '<h2>Está certo?</h2><section class="cx pd">' + '<div class="row"><div class="gr"><b class="gd n">' + diaTxt(g.dia) + " às " + g.hora + '</b><p class="s m">' + esc(c.modelo) + '</p></div>' + (soma ? '<p class="vv"><b class="n">' + rs(soma) + "</b><small>" + (g.orc && it.every(t => doOrc(g.orc, t)) ? "do orçamento" : "aproximado") + "</small></p>" : "") + '</div><ul class="its">' + it.map(t => "<li>" + ic("check") + esc(rotulo(t, g)) + "</li>").join("") + '</ul></section><label class="lb">Quer contar algo para a oficina?<textarea class="in" maxlength="200" data-i="ag.obs" placeholder="Opcional. Ex.: barulho na roda da frente">' + esc(g.obs) + "</textarea></label>" + b("agenda", ic("check") + (g.rem ? "Pedir o novo horário" : "Pedir este horário"), "bt g l gg") + '<p class="s m ce">A oficina confirma e você vê a resposta aqui.</p>';
      return topo(g.rem ? "Remarcar" : "Agendar", c) + '<div class="pg">' + fora + passos + corpo + (g.et > 1 || g.novo || g.rem ? b("voltaag", ic("chevron-left") + (g.et > 1 ? "Voltar" : "Deixar como estava"), "bt x") : "") + assina() + "</div>" + (g.et === 1 ? '<footer class="okz"><div class="gr"><small class="m">' + (it.length ? plural(it.length, "serviço", "serviços") + (soma ? ", aproximado" : "") : "Nenhum serviço marcado") + '</small><b class="n gd">' + (!it.length ? "" : soma ? rs(soma) : "Valor na oficina") + "</b></div>" + b("passo", "Escolher o dia", "bt g gg", arg(2) + (it.length ? "" : " disabled")) + "</footer>" : "");
    }
  };
  function cartaoS(s) {
    const x = s.itens[0], of = s.st === "ok", g = s.garantia ? s.data + s.garantia * DIA : 0;
    return b("abre", '<div class="row">' + (of ? fserv(x.t, "p") : '<span class="fs p sf">' + ic("pencil") + "</span>") + '<div class="gr"><b>' + esc(nomes(s.itens)) + '</b><p class="s m n">' + data(s.data) + " · " + mil(s.km) + " km</p></div>" + '<b class="n vl">' + rs(total(s.itens)) + '</b></div><div class="pe">' + (of ? '<span class="selo ' + (novo === s.id ? "bate" : "") + '">' + ic("badge-check") + "Confirmado pela oficina</span>" : s.st === "pend" ? '<span class="tg w">' + ic("clock") + "Esperando o OK da oficina</span>" : '<span class="anot">Anotado por você, sem confirmação</span>') + (of && g > Date.now() ? '<span class="s m n">Garantia até ' + data(g) + "</span>" : "") + "</div>", "sv " + s.st, arg("serv", s.id));
  }

  /* ---------- oficina ---------- */
  const pag = (t, sub, acao, corpo, cls) => '<header class="top"><div class="gr"><h1>' + t + '</h1><p class="s m el">' + sub + "</p></div>" + (acao || "") + '</header><div class="mn ' + (cls || "") + '">' + corpo + "</div>";
  const btLancar = () => b("ir", ic("plus") + "<span>Lançar serviço</span>", "bt p", arg("lancar"));
  function esperando() {
    const l = [];
    S.agenda.forEach(a => { if (a.st === "pedido") l.push({ em: a.em, k: "ag", a, c: carro(a.carro) }); if (a.st === "cancelado" && !a.visto) l.push({ em: a.mudou, k: "canc", a, c: carro(a.carro) }) });
    S.servicos.forEach(s => { if (s.st === "pend") l.push({ em: s.em || s.data, k: "serv", a: s, c: carro(s.carro) }) });
    S.orcs.forEach(o => { if (semDia(o)) l.push({ em: o.mudou, k: "orc", a: o, c: carro(o.carro) }); if (o.st === "recusado" && !o.visto) l.push({ em: o.mudou, k: "rec", a: o, c: carro(o.carro) }) });
    return l.filter(x => x.c).sort((a, z) => a.em - z.em);
  }
  const hojeAg = () => S.agenda.filter(a => ["confirmado", "chegou", "pronto"].includes(a.st) && ehHoje(a.dia) && carro(a.carro)).sort((a, z) => a.hora.localeCompare(z.hora));
  const chamou = c => S.chamados[c.id] && Date.now() - S.chamados[c.id] < 10 * DIA;
  const chamar = () => S.carros.map(c => ({ c, x: pior(c) })).filter(v => v.x.length && !ativo(v.c.id)).sort((a, z) => !!chamou(a.c) - !!chamou(z.c) || z.x[0].f - a.x[0].f);
  const espera = t => { const m = (Date.now() - t) / MIN; return '<span class="esp n ' + (m > 1440 ? "q" : "") + '">' + ic("clock") + ha(t) + "</span>" };
  const recado = v => { const x = v.x[0]; return "Oi, " + v.c.dono + "! Aqui é da " + S.oficina.nome + ". Pelo histórico, " + (x.st === "venc" ? "já passou da hora de cuidar de: " : "está chegando a hora de cuidar de: ") + v.x.filter(k => k.st === x.st).slice(0, 2).map(k => TIPOS[k.t].n.toLowerCase()).join(" e ") + " do seu " + v.c.modelo + ". Quer marcar um horário esta semana?" };
  function cEspera(e) {
    const { k, a, c } = e, y = k === "orc" ? a.itens.filter(i => i.sim) : [];
    const t = {
      ag: () => ["Quer vir <b>" + diaTxt(a.dia).toLowerCase() + " às " + a.hora + "</b>: " + esc(motivo(a).toLowerCase()) + "." + (a.orc ? " Orçamento aprovado." : "") + (a.obs ? " <q>" + esc(a.obs) + "</q>" : ""), b("agok", ic("check") + "Confirmar", "bt g", arg(a.id)), b("abre", "Sugerir outro", "bt x", arg("sugere", a.id))],
      serv: () => ["Anotou que fez aqui: <b>" + esc(nomes(a.itens).toLowerCase()) + "</b>, " + data(a.data) + ", " + mil(a.km) + " km.", b("darok", ic("check") + "Dar OK", "bt g", arg(a.id)), b("naook", "Não fiz", "bt x", arg(a.id))],
      orc: () => ["Aprovou " + y.length + " de " + a.itens.length + " itens do orçamento: <b>" + rs(total(y)) + "</b>. Falta marcar o dia.", b("abremarca", ic("calendar-days") + "Marcar dia", "bt g", arg(a.carro, "o:" + a.id)), b("doorc", "Lançar serviço", "bt x", arg(a.id))],
      canc: () => ["Cancelou o horário de <b>" + diaTxt(a.dia).toLowerCase() + " às " + a.hora + "</b>.", b("visto", ic("check") + "Entendi", "bt", arg("agenda", a.id)), ""],
      rec: () => ["Deixou o orçamento de " + rs(total(a.itens)) + " para depois.", b("visto", ic("check") + "Entendi", "bt", arg("orcs", a.id)), ""]
    }[k]();
    return '<article class="cx kd">' + quem(c, espera(e.em)) + "<p>" + t[0] + '</p><div class="row">' + t[1] + t[2] + "</div></article>";
  }
  function cHoje(a) {
    const c = carro(a.carro), r = { confirmado: ["", "Vai chegar"], chegou: ["f", "Na oficina"], pronto: ["v", "Pronto"] }[a.st];
    const txt = "Oi, " + c.dono + "! O " + c.modelo + " está pronto. Pode vir buscar. O serviço já está no seu app. " + S.oficina.nome;
    return '<article class="cx kd"><div class="row"><b class="gd n gr">' + a.hora + '</b><span class="tg ' + r[0] + '">' + r[1] + "</span></div>" + quem(c) + "<p>" + esc(motivo(a)) + (a.orc ? ". Orçamento aprovado" : "") + (a.obs ? ". <q>" + esc(a.obs) + "</q>" : "") + '</p><div class="row">' + (a.st === "confirmado" ? b("chegou", ic("check") + "Chegou", "bt g", arg(a.id)) + b("abre", "Mudar", "bt x", arg("sugere", a.id)) : a.st === "chegou" ? b("lancarag", ic("wrench") + "Lançar serviço", "bt g", arg(a.id)) : zap(c.tel, txt, "Avisar que está pronto", "bt")) + "</div></article>";
  }
  function cChama(v) {
    const x = v.x[0], ch = chamou(v.c), ult = servs(v.c.id).filter(s => s.st === "ok")[0];
    return '<article class="cx kd">' + quem(v.c) + '<div class="row"><div class="gr"><b>' + TIPOS[x.t].n + '</b><p class="s n">' + falta(x) + "</p></div>" + tag(x.st) + '</div><p class="s m">' + (ch ? "Chamado " + (ehHoje(S.chamados[v.c.id]) ? "hoje, " + hora(S.chamados[v.c.id]) : "em " + ddmm(S.chamados[v.c.id])) : ult ? "Última visita há " + tempo((Date.now() - ult.data) / DIA) : "Ainda não veio") + '</p><div class="row">' + zap(v.c.tel, recado(v), ch ? "Chamar de novo" : "Chamar", ch ? "bt" : "bt g", 'data-a="chamou" data-x="' + v.c.id + '"') + (ch ? b("abremarca", "Marcar horário", "bt x", arg(v.c.id, v.x.map(k => k.t).join(","))) : b("abre", "Ver mensagem", "bt x", arg("msg", v.c.id))) + "</div></article>";
  }
  const ofi = {
    hoje(u) {
      const e = esperando(), h = hojeAg(), c = chamar().filter(v => !chamou(v.c)), fut = S.agenda.filter(a => ["confirmado", "sugerido"].includes(a.st) && a.dia > meioDia(Date.now()) && carro(a.carro)).sort((a, z) => a.dia - z.dia || a.hora.localeCompare(z.hora)), nc = h.filter(a => a.st !== "pronto").length;
      const col = (k, n, i, l, al) => '<section class="col" data-col="' + k + '"><h2>' + ic(i) + n + '<span class="qt n ' + (al ? "w" : "") + '">' + al + "</span></h2>" + l + "</section>";
      const aba = (k, n, i, m, s) => b("aba", '<span class="h">' + ic(i) + n + '</span><strong class="n">' + m + "</strong><small>" + s + "</small>", "qu" + (k === "esp" && m ? " al" : ""), arg(k) + ' aria-pressed="' + (u.aba === k) + '"');
      return pag("Hoje", e.length ? plural(e.length, "cliente espera", "clientes esperam") + " sua resposta" : "Ninguém esperando resposta", btLancar(),
        '<div class="abas">' + aba("esp", "Esperando", "clock", e.length, e.length ? "mais antigo " + ha(e[0].em) : "tudo respondido") + aba("dia", "Vêm hoje", "car", h.length, nc ? plural(nc, "para atender", "para atender") : "nenhum agora") + aba("cha", "Chamar", "phone-forwarded", c.length, "de volta") + '</div><div class="cols" data-aba="' + u.aba + '">' +
        col("esp", "Esperando resposta", "clock", e.map(cEspera).join("") || vazio("Tudo respondido", "Pedido de horário, orçamento aprovado e serviço para conferir aparecem aqui."), e.length) +
        col("dia", "Vêm hoje", "car", (h.map(cHoje).join("") || vazio("Nenhum carro marcado para hoje", "Quando você confirmar um horário de hoje, ele aparece aqui.")) + b("abremarca", ic("plus") + "Marcar para um cliente", "bt l", arg("", "")) + (fut.length ? '<h3 class="sep">Próximos dias</h3><div class="cx ls">' + fut.map(a => b("abre", '<span class="qd n"><b>' + ddmm(a.dia) + "</b><small>" + a.hora + '</small></span><span class="gr"><b class="el">' + esc(carro(a.carro).dono) + '</b><small class="el">' + esc(motivo(a)) + (a.st === "sugerido" ? ", esperando o cliente" : "") + "</small></span>" + ic("chevron-right", "m"), "li", arg("sugere", a.id))).join("") + "</div>" : ""), nc) +
        col("cha", "Chamar de volta", "phone-forwarded", c.slice(0, 5).map(cChama).join("") || vazio("Ninguém para chamar agora", "Quando um carro chegar perto do prazo, ele aparece aqui."), c.length) + "</div>" + '<div class="so">' + assina() + "</div>", "hj");
    },
    carros(u) {
      const c = carro(u.car);
      return pag("Carros", plural(S.carros.length, "carro cadastrado", "carros cadastrados"), b("abre", ic("plus") + "<span>Novo carro</span>", "bt p", arg("novocarro")),
        '<section class="lc"><div class="fl"><label class="bu">' + ic("search") + '<input class="in" type="search" placeholder="Placa, dono ou modelo" aria-label="Buscar carro" data-i="busca" value="' + esc(u.busca) + '"></label>' + seg("fcar", u.filtro, [["todos", "Todos"], ["venc", "Vencidos"], ["perto", "Perto"], ["ok", "Em dia"]], "t") + '</div><div id="achados">' + achados() + '</div></section><section class="fi">' + (c ? ficha(c) : '<div class="vz">' + ic("car") + "<b>Escolha um carro</b><p>A ficha com histórico e prazos abre aqui.</p></div>") + "</section>", "duo" + (c ? " ab" : ""));
    },
    lancar(u) {
      const d = u.l, c = carro(d.car), orc = d.modo === "orc", n = Object.keys(d.it).length;
      if (u.feito) {
        const s = S.servicos.find(x => x.id === u.feito), k = s && carro(s.carro);
        if (k) return pag("Serviço lançado", esc(k.dono) + " já vê no app", "", '<div class="lancado">' + img("mecanico", "", "Mecânico trabalhando") + '<div class="cx pd"><span class="selo g bate">' + ic("badge-check") + "Confirmado por " + esc(S.oficina.nome) + "</span>" + quem(k) + '<p><b>' + esc(nomes(s.itens)) + '</b></p><p class="m n">' + mil(s.km) + " km · " + rs(total(s.itens)) + (s.garantia ? " · garantia até " + data(s.data + s.garantia * DIA) : "") + "</p>" + proxTxt(k, s) + zap(k.tel, "Oi, " + k.dono + "! O serviço do " + k.modelo + " está pronto: " + nomes(s.itens).toLowerCase() + ". Já está no seu histórico, com o nosso OK. " + S.oficina.nome, "Avisar " + esc(k.dono), "bt g l gg") + '<div class="par">' + b("outrol", ic("plus") + "Lançar outro", "bt") + b("ir", "Voltar para Hoje", "bt", arg("hoje")) + "</div></div></div>");
      }
      const passo = (i, t, feito, corpo, dir) => '<section class="et ' + (feito ? "feito" : "") + '"><h2><span class="n">' + (feito ? ic("check") : i) + "</span><span class=\"gr\">" + t + "</span>" + (dir || "") + "</h2>" + corpo + "</section>";
      const corpo = seg("modo", d.modo, [["feito", ic("wrench") + "Serviço feito"], ["orc", ic("hand-coins") + "Orçamento"]], "t") +
        (c ? '<div class="cx cesc">' + quem(c, b("tiracar", "Trocar", "bt x")) + "</div>" : passo(1, "Qual carro?", false, '<label class="bu">' + ic("search") + '<input class="in" type="search" autocapitalize="characters" placeholder="Digite a placa ou o nome" aria-label="Buscar carro" data-i="l.busca" value="' + esc(d.busca) + '"></label><div class="gc" id="escolhe">' + escolhe() + "</div>")) +
        erro(d.erro) + (c ? passo(2, orc ? "O que precisa fazer?" : "O que foi feito?", n > 0, '<div class="gs">' + COMUNS.map(t => b("lit", fserv(t) + "<b>" + TIPOS[t].c + "</b>" + '<span class="ck">' + ic("check") + "</span>", "gf", arg(t) + ' aria-pressed="' + !!d.it[t] + '"')).join("") + '</div><div class="chs">' + OUTROS.filter(t => d.todos || d.it[t] || P.ofi.r.clientWidth >= 760).map(t => b("lit", t === "outro" ? "Outro" : TIPOS[t].c, "ch", arg(t) + ' aria-pressed="' + !!d.it[t] + '"')).join("") + (d.todos || P.ofi.r.clientWidth >= 760 ? "" : b("maisl", ic("plus") + "Mais serviços", "ch mais")) + "</div>" + (d.it.outro ? '<label class="lb">Qual serviço?<input class="in" maxlength="60" data-i="l.outro" value="' + esc(d.outro) + '" placeholder="Ex.: troca de lâmpada"></label>' : "")) +
          (orc ? "" : passo(3, "Quilometragem no painel", d.kmOk, '<div class="kmz ' + (d.kmOk ? "ok" : "") + '"><input class="in n" inputmode="numeric" maxlength="9" aria-label="Quilometragem no painel" data-i="l.km" value="' + mil(inteiro(d.km)) + '"><span>km</span>' + (d.kmOk ? '<span class="tg v">' + ic("check") + "Conferido</span>" : b("kmok", ic("check") + "Está certo", "bt")) + '</div><p class="s m n">' + (d.kmOk ? "Último registro: " : "Calculado pelo uso do carro, confira no painel. Último registro: ") + mil(c.km) + " km.</p>")) +
          '</div><div class="lz2"><details class="cx det"' + ((d.mais == null ? P.ofi.r.clientWidth >= 960 : d.mais) ? " open" : "") + ' data-d="l.mais"><summary>' + ic("list", "m") + '<span class="gr"><b>' + (orc ? "Valores e recado" : "Valores, garantia e foto") + '</b><small class="el">Já preenchido com a sua tabela</small></span>' + ic("chevron-down", "m") + '</summary><div class="pd">' +
          (n ? Object.keys(d.it).map(t => '<label class="vx"><span class="gr">' + (t === "outro" ? esc(d.outro || "Outro serviço") : TIPOS[t].n) + '</span><span class="m">R$</span><input class="in n" inputmode="decimal" aria-label="Valor de ' + TIPOS[t].n + '" data-i="v.' + t + '" value="' + esc(d.it[t].v) + '"></label>').join("") : '<p class="s m">Escolha um serviço para ver o valor.</p>') +
          (orc ? "" : '<p class="lb">Garantia</p>' + seg("gar", String(d.gar), [["0", "Sem"], ["30", "30 dias"], ["90", "90 dias"], ["180", "180 dias"]], "t")) + '<label class="lb">Recado para o cliente<textarea class="in" maxlength="200" data-i="l.obs" placeholder="Opcional">' + esc(d.obs) + "</textarea></label>" + (orc ? "" : (d.foto ? '<img class="fotog" src="' + d.foto + '" alt="Foto do serviço">' : "") + foto("servico", d.foto ? "Trocar foto" : "Colocar foto do serviço", "bt")) + "</div></details>" : "");
      return pag("Lançar", c ? esc(c.dono) + ", " + esc(c.modelo) : "Carro, serviço, quilometragem e OK", "", '<div class="lz"><div class="lz1">' + corpo + "</div></div>") +
        (c ? '<footer class="okz"><div class="gr"><small class="m">' + (n ? plural(n, "serviço", "serviços") : "Nenhum serviço marcado") + '</small><b class="n gd" id="tot">' + rs(totD()) + "</b></div>" + b(orc ? "orcar" : "conclui", ic("check") + (orc ? "Mandar orçamento" : "Dar OK"), "bt g gg") + "</footer>" : "");
    },
    chamar() {
      const l = chamar(), f = l.filter(v => !chamou(v.c)), j = l.filter(v => chamou(v.c));
      return pag("Chamar de volta", f.length ? plural(f.length, "cliente com", "clientes com") + " manutenção perto ou vencida" : "Ninguém para chamar agora", "", (f.length ? '<div class="gk">' + f.map(cChama).join("") + "</div>" : vazio("Ninguém para chamar agora", "Quando um carro chegar perto do prazo, ele aparece aqui sozinho.")) + (j.length ? '<h2 class="sep">Já chamados</h2><div class="gk">' + j.map(cChama).join("") + "</div>" : "") + '<p class="aviso">' + ic("info") + "<span>O WhatsApp abre com o texto pronto. Quem envia é você. Carro com horário marcado não aparece nesta lista.</span></p>");
    },
    ajustes() {
      const o = S.oficina, tema = document.documentElement.dataset.theme || "";
      return pag("Ajustes", "O cliente vê a mudança na hora", "", '<div class="aj"><section class="cx pd"><h2>Sua oficina</h2><div class="row">' + logo("g") + '<div class="row wr">' + foto("logo", o.logo ? "Trocar logo" : "Colocar logo", "bt") + (o.logo ? b("tira", "Tirar", "bt x", arg("logo")) : "") + '</div></div><label class="lb">Nome<input class="in" maxlength="40" data-i="nome" value="' + esc(o.nome) + '"></label><label class="lb">WhatsApp<input class="in n" inputmode="tel" maxlength="16" data-i="tel" value="' + esc(o.tel) + '"></label><p class="lb">Cor</p><div class="cores">' + CORES.map((c, i) => b("cor", o.cor.toLowerCase() === c.toLowerCase() ? ic("check") : "", "", arg(c) + ' style="background:' + c + '" aria-label="Cor ' + (i + 1) + '" aria-pressed="' + (o.cor.toLowerCase() === c.toLowerCase()) + '"')).join("") + '<label class="outra" style="background:' + (CORES.some(c => c.toLowerCase() === o.cor.toLowerCase()) ? "var(--card)" : o.cor) + '">' + ic("plus") + '<input type="color" data-i="cor" value="' + o.cor + '" aria-label="Escolher outra cor"></label></div><p class="lb">Foto da capa</p><img class="fotog" src="' + esc(o.capa || "fotos/capa.webp") + '" alt="Capa atual"><div class="row wr">' + foto("capa", "Trocar capa", "bt") + (o.capa ? b("tira", "Voltar para a de exemplo", "bt x", arg("capa")) : "") + "</div></section>" +
        '<section class="cx pd"><h2>Serviços</h2><p class="s m">Preço e prazo que já entram preenchidos quando você lança. São exemplos: ajuste para a sua oficina e siga o manual de cada carro.</p><div class="tb"><div class="cab"><span>Serviço</span><span>R$</span><span>Km</span><span>Meses</span></div>' + Object.keys(TIPOS).filter(t => t !== "outro").map(t => "<div><span>" + TIPOS[t].n + "</span>" + ["v", "km", "m"].map(k => '<input class="in n" inputmode="numeric" aria-label="' + { v: "Preço", km: "Quilômetros", m: "Meses" }[k] + " de " + TIPOS[t].n + '" data-i="t.' + t + "." + k + '" value="' + (S.tabela[t][k] ? mil(S.tabela[t][k]) : "") + '" placeholder="0">').join("") + "</div>").join("") + '</div></section><div class="aj3"><section class="cx pd"><h2>Aparência</h2>' + seg("tema", tema, [["", "Automático"], ["light", "Claro"], ["dark", "Escuro"]], "t") + '</section><section class="cx pd"><h2>Demonstração</h2><p class="s m">Carros, donos e preços são inventados. O que você cadastrar fica só neste aparelho.</p><div class="row wr">' + b("copia", ic("link") + "Copiar link com esta marca", "bt") + b("zera", ic("rotate-ccw") + "Recomeçar", "bt d") + '</div></section></div></div><div class="so">' + assina() + "</div>");
    }
  };
  const proxTxt = (c, s) => { const x = saude(c).find(h => h.u && h.u.id === s.id); return x ? '<p class="s m n">Próxima: ' + TIPOS[x.t].n.toLowerCase() + (x.kmAte ? " com " + mil(x.kmAte) + " km ou" : "") + " até " + data(x.ate) + ". O app avisa.</p>" : "" };
  const totD = () => Object.values(U.ofi.l.it).reduce((a, i) => a + valor(i.v), 0);
  const limpa = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f\s-]/g, "");
  const acha = t => S.carros.filter(c => limpa(c.placa + c.dono + c.modelo).includes(limpa(t)));
  function achados() {
    const u = U.ofi, l = acha(u.busca).filter(c => u.filtro === "todos" || estado(c) === u.filtro);
    return l.map(c => b("vecar", fcarro(c, "p") + '<span class="gr"><b class="el">' + esc(c.modelo) + '</b><small class="el">' + esc(c.dono) + " · " + esc(c.placa) + "</small></span>" + tag(estado(c)), "li", arg(c.id) + ' aria-current="' + (u.car === c.id) + '"')).join("") || vazio("Nenhum carro aqui", u.busca ? "Confira a placa ou cadastre um carro novo." : "Mude o filtro acima.");
  }
  function escolhe() {
    const t = U.ofi.l.busca, na = c => S.agenda.some(a => a.carro === c.id && a.st === "chegou" && ehHoje(a.dia)), hj = c => S.agenda.some(a => a.carro === c.id && a.st === "confirmado" && ehHoje(a.dia)), l = acha(t).sort((a, z) => na(z) - na(a) || hj(z) - hj(a));
    return l.slice(0, 8).map(c => b("lcar", fcarro(c, "p") + '<span class="gr"><b class="n">' + esc(c.placa) + '</b><small class="el">' + esc(c.dono) + ", " + esc(c.modelo) + "</small></span>" + (na(c) ? '<span class="tg f">Na oficina</span>' : hj(c) ? '<span class="tg">Vem hoje</span>' : ""), "li cx", arg(c.id))).join("") + b("abre", '<span class="fc p sf">' + ic("plus") + '</span><span class="gr"><b>Carro novo</b><small>' + (t && !l.length ? "Não achei esse. Cadastre agora" : "Cadastrar em um minuto") + "</small></span>", "li cx", arg("novocarro", "lancar"));
  }
  function ficha(c) {
    const l = servs(c.id), fts = futuros(c.id), p = pior(c), ult = l.find(s => s.st === "ok"), U2 = uso(c), vis = visitas(c, 1)[0], h = saude(c), calm = h.filter(x => x.st === "ok").sort((a, z) => a.previsto - z.previsto), sem = h.filter(x => x.st === "sem");
    return '<div class="row vt">' + b("fechacar", ic("chevron-left") + "Carros", "bt x", "") + "</div>" + '<div class="ftop">' + fcarro(c, "capaf") + '<div class="fdir"><div class="row"><div class="gr"><h2 class="gd">' + esc(c.modelo) + '</h2><p class="s m">' + esc(c.ano) + " · " + placa(c) + "</p></div>" + b("abre", ic("pencil"), "bt k", arg("editacar", c.id) + ' aria-label="Editar carro"') + '</div><dl class="fx"><div><dt>Dono</dt><dd>' + esc(c.dono) + "</dd></div><div><dt>WhatsApp</dt><dd class=\"n\">" + esc(c.tel || "Sem número") + '</dd></div><div><dt>Quilometragem</dt><dd class="n">' + mil(c.km) + " km" + (parado(c) > 30 ? " há " + tempo(parado(c)) : "") + '</dd></div><div><dt>Roda por mês</dt><dd class="n">' + (U2.v ? (U2.real ? "" : "Uns ") + mil(U2.v) + " km" + (U2.real ? "" : ", estimado") : "Sem média ainda") + '</dd></div><div><dt>Última visita</dt><dd class="n">' + (ult ? data(ult.data) : "Nenhuma") + '</dd></div><div><dt>Próxima visita</dt><dd>' + (vis ? (vis.ja ? "Agora" : mesAno(vis.d)) : "Sem previsão") + '</dd></div></dl><div class="par">' + b("lancarcar", ic("wrench") + "Lançar serviço", "bt g", arg(c.id)) + b("abremarca", ic("calendar-days") + "Marcar horário", "bt", arg(c.id, "")) + (c.tel ? zap(c.tel, "Oi, " + c.dono + "! Aqui é da " + S.oficina.nome + ".", "WhatsApp", "bt") : "") + b("vercli", ic("smartphone") + "Ver como cliente", "bt", arg(c.id)) + "</div></div></div>" +
      (fts.length ? "<h2>" + (fts.length > 1 ? "Horários marcados" : "Horário marcado") + '</h2><div class="cx ls">' + fts.map(a => { const l = linhaAg(a), m = ["confirmado", "sugerido", "pedido"].includes(a.st), dentro = '<span class="gr"><b class="n">' + diaTxt(a.dia) + " às " + a.hora + "</b><small>" + esc(motivo(a)) + '</small></span><span class="tg ' + l[0] + '">' + (a.st === "pedido" ? "Esperando você" : a.st === "sugerido" ? "Esperando o cliente" : l[1]) + "</span>"; return m ? b("abre", dentro + ic("chevron-right", "m"), "li", arg("sugere", a.id)) : '<div class="li">' + dentro + "</div>" }).join("") + "</div>" : "") +
      '<h2>Plano do carro</h2><div class="cx ls">' + (p.length ? p.map(x => '<div class="li">' + fserv(x.t, "p") + '<span class="gr"><b>' + TIPOS[x.t].n + '</b><small class="n">' + falta(x) + "</small></span>" + tag(x.st) + "</div>").join("") : '<div class="li">' + ic("circle-check", "t-ok") + "<span>" + (l.length ? "Nada vencido nem perto do prazo" : "Sem histórico ainda") + "</span></div>") + "</div>" + (vis ? '<div class="cx pd vi"><div class="row"><div class="gr"><b>Dá para oferecer na próxima visita</b><p class="s m n">' + (vis.ja ? "Já está na hora" : mesAno(vis.d) + ", perto dos " + mil(vis.km) + " km") + '</p></div><b class="n">' + rs(vis.v) + '</b></div><ul class="its">' + vis.t.map(t => "<li>" + ic("check") + TIPOS[t].n + "</li>").join("") + "</ul>" + b("orcplano", ic("hand-coins") + "Montar orçamento", "bt l", arg(c.id, vis.t.join(","))) + "</div>" : "") + '<details class="cx"' + (U.ofi.plano ? " open" : "") + ' data-d="plano"><summary>' + ic("list", "m") + '<span class="gr"><b>Resto do plano</b><small>' + calm.length + " em dia, " + sem.length + " sem registro</small></span>" + ic("chevron-down", "m") + '</summary><div class="ls">' + calm.concat(sem).map(x => '<div class="li">' + fserv(x.t, "p") + '<span class="gr"><b>' + TIPOS[x.t].n + '</b><small class="n">' + (x.u ? falta(x) + ", " + mesAno(x.previsto) : "Vale perguntar ao dono") + "</small></span>" + (x.u ? tag(x.st) : "") + "</div>").join("") + "</div></details><h2>Histórico</h2>" + (l.length ? '<ol class="tl">' + l.map(s => '<li class="' + s.st + '">' + cartaoS(s).replace("Anotado por você", "Anotado pelo dono").replace("Esperando o OK da oficina", "Esperando o seu OK") + "</li>").join("") + "</ol>" : vazio("Nenhum serviço ainda", "O primeiro que você lançar aparece aqui."));
  }

  /* ---------- folhas ---------- */
  const cab = t => '<header><h2 class="gr">' + t + "</h2>" + b("fecha", ic("x"), "bt x k", 'aria-label="Fechar"') + "</header>";
  const campo = (n, k, v, x) => '<label class="lb">' + n + '<input class="in" data-i="f.' + k + '" value="' + esc(v) + '" ' + (x || "") + "></label>";
  const diasBt = (f, a) => '<div class="dias">' + diasOfi().map(d => { const x = lotado(d, a && a.id); return b("sdia", "<small>" + (ehHoje(d) ? "hoje" : semana(d)) + '</small><b class="n">' + new Date(d).getDate() + "</b>" + (x ? "<small>lotado</small>" : ""), "dd", arg(d) + ' aria-pressed="' + (f.dia === d) + '"' + (x ? " disabled" : "")) }).join("") + "</div>";
  const horasBt = (f, a) => '<div class="horas n">' + horasDo(f.dia).map(h => b("shora", h, "bt", arg(h) + ' aria-pressed="' + (f.hora === h) + '"' + (ocupado(f.dia, h, a && a.id) || passou(f.dia, h) || (a && f.dia === a.dia && h === a.hora) ? " disabled" : ""))).join("") + "</div>";
  const marcaQuem = t => acha(t || "").slice(0, 8).map(c => b("mcar", fcarro(c, "p") + '<span class="gr"><b class="el">' + esc(c.dono) + '</b><small class="el">' + esc(c.placa) + " · " + esc(c.modelo) + "</small></span>" + ic("chevron-right", "m"), "li cx", arg(c.id))).join("") + b("abre", '<span class="fc p sf">' + ic("plus") + '</span><span class="gr"><b>Carro novo</b><small>Cadastrar e já marcar</small></span>', "li cx", arg("novocarro", "marcar"));
  const folhas = {
    carros: (f, u) => cab("Seus carros") + '<div class="cp"><div class="ls cx">' + doDono(carro(u.car)).map(c => b("trocacar", fcarro(c, "p") + '<span class="gr"><b>' + esc(c.modelo) + '</b><small class="n">' + esc(c.ano) + " · " + esc(c.placa) + "</small></span>" + tag(estado(c)) + (c.id === u.car ? ic("check") : ""), "li", arg(c.id))).join("") + '</div><p class="s m">Tem outro carro? Peça para a oficina cadastrar.</p></div>',
    fotocarro: (f, u) => { const c = carro(u.car); return cab(esc(c.modelo)) + '<div class="cp">' + fcarro(c, "capaf") + foto("carro", c.foto ? "Trocar pela foto do meu carro" : "Colocar foto do meu carro", "bt l", arg(c.id)) + "</div>" },
    km: (f, u) => cab("Quantos km no painel?") + '<div class="cp"><div class="kmz"><input class="in n" inputmode="numeric" maxlength="9" aria-label="Quilometragem" data-i="f.km" value="' + mil(f.km == null ? carro(u.car).km : inteiro(f.km)) + '"><span>km</span></div><p class="s m n">Último: ' + mil(carro(u.car).km) + " km, em " + data(carro(u.car).kmEm) + "." + (estima(carro(u.car)) > carro(u.car).km + 50 ? " Pelo seu uso, deve estar perto de " + mil(estima(carro(u.car))) + "." : "") + '</p><p class="s m">Cada atualização fica guardada e melhora a previsão das datas.</p>' + erro(f.erro) + b("salvakm", ic("check") + (f.duvida ? "Sim, são " + mil(f.duvida) + " km" : "Salvar"), "bt g l gg") + "</div>",
    item: (f, u) => {
      const c = carro(u.car), x = saude(c).find(h => h.t === f.y), T = TIPOS[f.y], P2 = S.tabela[f.y]; if (!x) return cab(T.n);
      return cab(T.n) + '<div class="cp">' + img(T.foto, "fotog", T.n) + (x.u ? '<div class="row"><b class="gd gr n t-' + x.st + '">' + falta(x) + "</b>" + tag(x.st) + '</div><div class="bar ' + x.st + '"><i style="width:' + Math.min(100, Math.max(5, x.f * 100)) + '%"></i></div>' : '<b class="gd">Sem registro</b>') + "<p>" + T.pq + "</p>" + (x.u ? '<dl class="fx"><div><dt>Última vez</dt><dd class="n">' + data(x.u.data) + '</dd></div><div><dt>Com</dt><dd class="n">' + mil(x.u.km) + " km</dd></div><div><dt>Quem registrou</dt><dd>" + (x.u.st === "ok" ? "A oficina" : "Você") + '</dd></div><div><dt>Fazer até</dt><dd class="n">' + (x.kmAte ? mil(x.kmAte) + " km ou " : "") + data(x.ate) + "</dd></div></dl>" + (x.st === "venc" ? "" : '<p class="s m">Pelo seu uso, chega a hora em <b>' + mesAno(x.previsto) + "</b>.</p>") : "") + '<p class="aviso">' + ic("info") + '<span class="n">Prazo de exemplo: ' + [P2.km ? "a cada " + mil(P2.km) + " km" : "", P2.m ? (P2.km ? "" : "a cada ") + P2.m + " meses" : ""].filter(Boolean).join(" ou ") + ". O certo é o do manual do seu carro.</span></p>" + b("marcar", ic("calendar-days") + "Marcar horário", "bt g l gg", arg(MOTIVOS[f.y] ? f.y : "motor")) + "</div>";
    },
    serv: (f, u, v) => {
      const s = S.servicos.find(x => x.id === f.y); if (!s) return ""; const g = s.garantia ? s.data + s.garantia * DIA : 0, of = s.st === "ok";
      return cab(data(s.data)) + '<div class="cp">' + (s.foto ? '<img class="fotog" src="' + s.foto + '" alt="Foto do serviço">' : "") + (of ? '<span class="selo g">' + ic("badge-check") + "Confirmado por " + esc(S.oficina.nome) + "</span>" : '<p class="aviso">' + ic(s.st === "pend" ? "clock" : "pencil") + "<span>" + (s.st === "pend" ? "Esperando a oficina conferir e dar o OK." : (v === "cli" ? "Anotado por você" : "Anotado pelo dono") + ". Não vale como confirmação da oficina.") + "</span></p>") + '<div class="tab">' + s.itens.map(i => "<p><span>" + esc(i.n) + '</span><b class="n">' + rs(i.v) + "</b></p>").join("") + '<p><span>Total</span><b class="n">' + rs(total(s.itens)) + '</b></p></div><dl class="fx"><div><dt>Quilometragem</dt><dd class="n">' + mil(s.km) + ' km</dd></div><div><dt>Garantia</dt><dd class="n">' + (g ? (g > Date.now() ? "Até " + data(g) : "Terminou em " + data(g)) : "Sem garantia") + "</dd></div></dl>" + (s.obs ? "<p><b>Recado:</b> " + esc(s.obs) + "</p>" : "") + (v === "cli" && !of ? b("apaga", ic("trash-2") + "Apagar esta anotação", "bt d l", arg(s.id)) : v === "ofi" && of ? b("apaga", ic("trash-2") + "Apagar este serviço", "bt d l", arg(s.id)) : "") + "</div>";
    },
    orc: f => { const o = S.orcs.find(x => x.id === f.y); if (!o) return ""; const y = o.itens.filter(i => i.sim); return cab("Orçamento") + '<div class="cp">' + (o.obs ? "<p>" + esc(o.obs) + "</p>" : "") + '<p class="s m">Toque para tirar ou colocar. Só será feito o que você aprovar.</p><div class="cx ls">' + o.itens.map((i, n) => b("orcit", '<span class="cxk">' + ic("check") + '</span><span class="gr"><b>' + esc(i.n) + '</b></span><b class="n">' + rs(i.v) + "</b>", "li", arg(o.id, n) + ' role="checkbox" aria-checked="' + !!i.sim + '"')).join("") + '</div><div class="row"><span class="gr">Você aprova</span><b class="num n">' + rs(total(y)) + "</b></div>" + erro(f.erro) + b("aprova", ic("check") + (y.length === o.itens.length ? "Aprovar tudo" : "Aprovar " + plural(y.length, "item", "itens")), "bt g l gg", arg(o.id) + (y.length ? "" : " disabled")) + b("recusa", "Deixar para depois", "bt l", arg(o.id)) + "</div>" },
    aprovado: f => { const o = S.orcs.find(x => x.id === f.y); if (!o) return ""; const y = o.itens.filter(i => i.sim), a = futuros(o.carro).find(x => ["pedido", "confirmado"].includes(x.st)); return cab("Quer marcar o dia?") + '<div class="cp"><p>Você aprovou ' + plural(y.length, "item", "itens") + '. Agora é só escolher quando levar o carro.</p><div class="tab">' + y.map(i => "<p><span>" + esc(i.n) + '</span><b class="n">' + rs(i.v) + "</b></p>").join("") + '<p><span>Total</span><b class="n">' + rs(total(y)) + "</b></p></div>" + (a ? b("junta", ic("check") + "Fazer " + diaTxt(a.dia).toLowerCase() + " às " + a.hora, "bt g l gg", arg(o.id, a.id)) + '<p class="s m ce">Você já tem esse horário. Fica tudo na mesma ida.</p>' + b("marcaorc", "Escolher outro dia", "bt l", arg(o.id)) : b("marcaorc", ic("calendar-days") + "Escolher o dia", "bt g l gg", arg(o.id))) + b("fecha", "Marcar depois", "bt x l") + "</div>" },
    anotar: f => cab("Anotar serviço") + '<div class="cp"><div><p class="lb">O que foi feito?</p><p class="s m">Pode marcar mais de um, se foi no mesmo dia.</p></div><div class="chs">' + Object.keys(TIPOS).map(t => b("ft", TIPOS[t].c === "Outros" ? "Outro" : TIPOS[t].c, "ch", arg(t) + ' aria-pressed="' + f.ts.includes(t) + '"')).join("") + "</div>" + (f.ts.includes("outro") ? campo("Qual?", "nome", f.nome, 'maxlength="60"') : "") + '<p class="lb">Onde você fez?</p>' + seg("fo", f.onde || "aqui", [["aqui", "Nesta oficina"], ["fora", "Em outro lugar"]], "t") + '<p class="s m">' + (f.onde === "fora" ? "Fica como anotação sua. Não entra como confirmado." : "A oficina confere e dá o OK. Até lá, fica como anotação sua.") + '</p><div class="par">' + campo("Quilometragem", "km", f.km, 'inputmode="numeric"') + campo("Data", "data", f.data, 'type="date" max="' + iso() + '"') + "</div>" + (f.ts.length ? '<div class="vxs"><p class="lb">Quanto pagou? Opcional</p>' + f.ts.map(t => '<label class="vx"><span class="gr">' + (t === "outro" ? "Outro" : TIPOS[t].n) + '</span><span class="m">R$</span><input class="in n" inputmode="decimal" aria-label="Valor pago em ' + TIPOS[t].n + '" data-i="f.v_' + t + '" value="' + esc(f["v_" + t]) + '"></label>').join("") + "</div>" : "") + erro(f.erro) + b("anota", ic("check") + (f.duvida ? "Sim, são " + mil(f.duvida) + " km" : "Salvar"), "bt g l gg") + "</div>",
    marcah: f => {
      const c = carro(f.y); if (!c) return cab("Marcar para quem?") + '<div class="cp"><label class="bu">' + ic("search") + '<input class="in" type="search" placeholder="Digite a placa ou o nome" aria-label="Buscar carro" data-i="f.q" value="' + esc(f.q) + '"></label><div class="fl0" id="marcaq">' + marcaQuem(f.q) + "</div></div>";
      const soma = f.ts.reduce((a, t) => a + preco(t, f.orc), 0), op = COMUNS.concat(OUTROS).filter(t => t !== "outro" || f.ts.includes(t));
      return cab("Marcar horário") + '<div class="cp">' + quem(c) + '<p class="lb">O que vai fazer?</p><div class="chs">' + op.map(t => b("mts", t === "outro" ? esc(rotulo(t, f)) : TIPOS[t].c, "ch", arg(t) + ' aria-pressed="' + f.ts.includes(t) + '"')).join("") + '</div><p class="lb">Que dia?</p>' + diasBt(f) + (f.dia ? '<p class="lb">Que horas?</p>' + horasBt(f) : "") + '<label class="lb">Observação<textarea class="in" maxlength="200" data-i="f.obs" placeholder="Opcional">' + esc(f.obs) + "</textarea></label>" + b("marcaofi", ic("check") + "Marcar" + (f.ts.length && soma ? ", " + rs(soma) : ""), "bt g l gg", f.ts.length && f.dia && f.hora ? "" : "disabled") + '<p class="s m ce">' + (f.ts.length && f.dia && f.hora ? esc(c.dono) + " vê na hora, já confirmado." : !f.ts.length ? "Marque pelo menos um serviço." : "Escolha o dia e a hora.") + "</p></div>";
    },
    venda: (f, u) => {
      const c = carro(u.car), of = servs(c.id).filter(s => s.st === "ok"), me = servs(c.id).filter(s => s.st !== "ok"), l = f.meu ? servs(c.id) : of, pr = of[of.length - 1];
      const txt = c.modelo + " " + c.ano + ", placa " + c.placa + ", " + mil(c.km) + " km.\nServiços confirmados por " + S.oficina.nome + ":\n" + of.map(s => data(s.data) + ", " + mil(s.km) + " km: " + nomes(s.itens)).join("\n") + (f.meu && me.length ? "\n\nAnotado pelo dono, sem confirmação:\n" + me.map(s => data(s.data) + ", " + mil(s.km) + " km: " + nomes(s.itens)).join("\n") : "");
      return cab("Para mostrar na venda") + '<div class="cp doc">' + fcarro(c, "capaf") + '<div><h2 class="gd">' + esc(c.modelo) + " " + esc(c.ano) + "</h2><p>" + placa(c) + ' <span class="n">' + mil(c.km) + ' km</span></p></div><div class="prova">' + ic("badge-check") + '<div><b class="n">' + plural(of.length, "serviço confirmado", "serviços confirmados") + '</b><p class="s">' + (pr ? "por " + esc(S.oficina.nome) + ", desde " + new Date(pr.data).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) : "O primeiro serviço na oficina começa a lista") + '</p></div></div><ol class="tl v">' + l.map(s => '<li class="' + s.st + '"><b>' + esc(nomes(s.itens)) + '</b><p class="s m n">' + data(s.data) + " · " + mil(s.km) + " km</p>" + (s.st === "ok" ? "" : '<p class="anot">Anotado pelo dono, sem confirmação</p>') + "</li>").join("") + "</ol>" + (me.length ? '<button type="button" class="row sws" data-a="vmeu" role="switch" aria-checked="' + !!f.meu + '"><span class="gr">Mostrar também o que eu anotei</span><span class="sw"></span></button>' : "") + '<p class="s m">Os valores que você pagou não aparecem.</p>' + zap("", txt, "Mandar pelo WhatsApp", "bt g l gg") + b("copiatxt", ic("copy") + "Copiar o texto", "bt l") + "</div>";
    },
    sugere: f => {
      const a = S.agenda.find(x => x.id === f.y); if (!a) return ""; const c = carro(a.carro), dia = f.dia || "", ped = a.st === "pedido";
      return cab(ped ? "Sugerir outro horário" : "Mudar horário") + '<div class="cp">' + quem(c) + '<p class="n">' + (ped ? "Pediu " : "Marcado para ") + "<b>" + diaTxt(a.dia).toLowerCase() + " às " + a.hora + "</b>, " + motivo(a).toLowerCase() + '.</p><p class="lb">Que dia?</p>' + diasBt(f, a) + (dia ? '<p class="lb">Que horas?</p>' + horasBt(f, a) : "") + b("sugere", ic("check") + "Mandar sugestão", "bt g l gg", arg(a.id) + (dia && f.hora ? "" : " disabled")) + (ped ? "" : '<label class="lb">Vai desmarcar? Conte o motivo<input class="in" maxlength="120" data-i="f.mot" value="' + esc(f.mot) + '" placeholder="Opcional. O cliente vê esse texto"></label>' + b("ocancela", "Desmarcar este horário", "bt d l", arg(a.id))) + "</div>";
    },
    msg: f => { const v = chamar().find(z => z.c.id === f.y); if (!v) return cab("Mensagem") + '<div class="cp"><p>Este carro já não precisa ser chamado.</p></div>'; const t = f.txt == null ? recado(v) : f.txt; return cab("Mensagem para " + esc(v.c.dono)) + '<div class="cp">' + quem(v.c, tag(v.x[0].st)) + '<label class="lb">Pode mudar o texto<textarea class="in al" maxlength="500" data-i="f.txt">' + esc(t) + "</textarea></label>" + zap(v.c.tel, t, "Abrir no WhatsApp", "bt g l gg", 'id="zmsg" data-a="chamou" data-x="' + v.c.id + '"') + '<p class="s m ce">Abre com o texto pronto. Quem envia é você.</p></div>' },
    novocarro: f => cab("Novo carro") + '<div class="cp">' + campo("Placa", "placa", f.placa, 'maxlength="8" autocapitalize="characters" autocomplete="off" placeholder="ABC1D23" style="text-transform:uppercase"') + campo("Modelo", "modelo", f.modelo, 'maxlength="40" placeholder="Ex.: Volkswagen Gol"') + '<div class="par">' + campo("Ano", "ano", f.ano, 'inputmode="numeric" maxlength="4"') + campo("Km no painel", "km", f.km, 'inputmode="numeric" maxlength="9"') + "</div>" + campo("Nome do dono", "dono", f.dono, 'maxlength="30"') + campo("WhatsApp do dono", "tel", f.tel, 'inputmode="tel" maxlength="16" placeholder="(81) 90000-0000"') + (f.foto ? '<img class="fotog" src="' + f.foto + '" alt="Foto do carro">' : "") + foto("novo", f.foto ? "Trocar foto" : "Tirar foto do carro", "bt l") + erro(f.erro) + b("cadastra", ic("check") + "Cadastrar", "bt g l gg") + "</div>",
    editacar: f => { const c = carro(f.y); if (!c) return ""; const g = k => f[k] == null ? c[k] : f[k]; return cab("Editar carro") + '<div class="cp">' + fcarro(c, "capaf") + foto("carro", "Trocar foto", "bt l", arg(c.id)) + campo("Modelo", "modelo", g("modelo"), 'maxlength="40"') + '<div class="par">' + campo("Ano", "ano", g("ano"), 'inputmode="numeric" maxlength="4"') + campo("Quilometragem", "km", g("km"), 'inputmode="numeric" maxlength="9"') + "</div>" + campo("Nome do dono", "dono", g("dono"), 'maxlength="30"') + campo("WhatsApp do dono", "tel", g("tel"), 'inputmode="tel" maxlength="16"') + erro(f.erro) + b("salvacar", ic("check") + "Salvar", "bt g l gg", arg(c.id)) + b("excluicar", ic("trash-2") + "Excluir carro", "bt d l", arg(c.id)) + "</div>" }
  };
  const iso = t => { const d = new Date(t || Date.now()); return new Date(d - d.getTimezoneOffset() * MIN).toISOString().slice(0, 10) };

  /* ---------- pintura ---------- */
  const NAV = { cli: [["carro", "Meu carro", "car"], ["plano", "Plano", "list"], ["hist", "Histórico", "history"], ["agendar", "Agendar", "calendar-days"]], ofi: [["hoje", "Hoje", "clipboard-list"], ["carros", "Carros", "car"], ["lancar", "Lançar", "wrench"], ["chamar", "Chamar", "phone-forwarded"], ["ajustes", "Ajustes", "settings"]] };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)), lum = c => { const n = c.map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * n[0] + .7152 * n[1] + .0722 * n[2] }, contr = (a, b2) => { const x = lum(a), y = lum(b2); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) };
  function cores() {
    const c = rgb(S.oficina.cor), ate = (fundo, alvo, min) => { let k = 0, x = c; while (contr(x, fundo) < min && k < 1) { k += .05; x = c.map((v, i) => Math.round(v + (alvo[i] - v) * k)) } return "rgb(" + x.join(",") + ")" };
    const r = document.documentElement.style, sobre = contr(c, [255, 255, 255]) >= 4.3;
    r.setProperty("--marca", S.oficina.cor); r.setProperty("--sobre", sobre ? "#fff" : "#14171b"); r.setProperty("--mt-c", ate([255, 255, 255], [0, 0, 0], 5.7)); r.setProperty("--mt-e", ate([23, 27, 32], [255, 255, 255], 6));
    $('meta[name="theme-color"]').content = S.oficina.cor; document.title = (S.oficina.nome || "Oficina") + " · Demonstração Rendelab";
  }
  function pinta(v) {
    if (!v) { cores(); pinta("cli"); pinta("ofi"); return }
    const u = U[v], R = P[v];
    if (v === "cli" && !carro(u.car)) u.car = S.carros.length ? S.carros[0].id : "";
    const chave = u.tela + (u.car || "") + (v === "cli" ? u.ag.et + u.sub + u.plano : u.feito + (u.tela === "lancar" ? u.l.modo : "")), velho = $$("[data-rola]", R.r).concat(R.corpo).map(e => e.scrollTop), mudou = R.chave !== chave;
    R.corpo.innerHTML = v === "cli" && !u.car ? vazio("Nenhum carro cadastrado", "Cadastre o primeiro no painel da oficina.") : (v === "cli" ? cli : ofi)[u.tela](u);
    R.r.dataset.tela = u.tela; R.corpo.classList.toggle("entra", mudou);
    const alvo = R.corpo; if (mudou) { if (!(v === "ofi" && u.tela === "lancar" && R.chave.startsWith("lancar"))) alvo.scrollTop = 0; R.chave = chave } else alvo.scrollTop = velho[velho.length - 1];
    const n = v === "ofi" ? { hoje: esperando().length } : { carro: S.orcs.filter(o => o.carro === u.car && o.st === "enviado").length + futuros(u.car).filter(a => a.st === "sugerido").length + desmarcados(u.car).length + S.orcs.filter(o => o.carro === u.car && semDia(o)).length };
    R.nav.innerHTML = (v === "ofi" ? '<span class="lgn">' + logo("p") + "</span>" : "") + NAV[v].map(t => (t[0] === "ajustes" ? '<span class="sp"></span>' : "") + b("ir", ic(t[2]) + "<span>" + t[1] + "</span>" + (n[t[0]] ? '<em class="n" aria-label="' + n[t[0]] + ' esperando">' + n[t[0]] + "</em>" : ""), "v", arg(t[0]) + (u.tela === t[0] ? ' aria-current="page"' : ""))).join("");
    const f = u.folha, fk = f ? f.k + (f.y || "") : "", abriu = f && R.fk !== fk, fechou = !f && R.fk; R.fk = fk;
    const ft = R.folha.scrollTop; R.veu.hidden = !f; R.folha.innerHTML = f ? folhas[f.k](f, u, v) : "";
    if (abriu || mudou) R.toast.hidden = true;   // o aviso não pode cobrir o botão da tela seguinte
    if (abriu) { R.volta = document.activeElement && R.r.contains(document.activeElement) ? document.activeElement.dataset : null; R.folha.scrollTop = 0; R.folha.focus({ preventScroll: true }) } else R.folha.scrollTop = ft;
    if (fechou) R.fk = "";
  }
  /* Botão voltar do celular: fecha a folha ou volta para a primeira tela, em vez de sair do app */
  const CASA = { cli: "carro", ofi: "hoje" }, naTela = () => vista === "dono" ? "ofi" : "cli";
  let marcou = false;
  function marcaVolta() { if (vista === "duo" || marcou) return; const u = U[naTela()]; if (u.folha || u.tela !== CASA[naTela()]) { try { history.pushState({ app: 1 }, ""); marcou = true } catch (e) {} } }
  addEventListener("popstate", () => { marcou = false; const v = naTela(), u = U[v]; if (u.folha) u.folha = null; else if (v === "ofi" && u.tela === "carros" && u.car) u.car = ""; else if (u.tela !== CASA[v]) { u.tela = CASA[v]; u.feito = ""; u.ag = { et: 1 } } else return; pinta(); marcaVolta() });
  const relogio = {};
  function diz(v, t, volta) {
    const e = P[v].toast; clearTimeout(relogio[v]); e.innerHTML = "<span>" + esc(t) + "</span>" + (volta ? b("desfaz", ic("undo-2") + "Desfazer", "") : ""); e.hidden = false; P[v].desfaz = volta || null;
    relogio[v] = setTimeout(() => { e.hidden = true; P[v].desfaz = null }, volta ? 7000 : 3500);
  }
  /* Toda mudança passa por aqui: guarda como estava, muda, grava, pinta e oferece Desfazer */
  function muda(v, texto, fn, semVolta) {
    const antes = JSON.stringify(S), telas = JSON.stringify(U); fn();
    if (!BANCO.gravar(S)) { S = JSON.parse(antes); U = JSON.parse(telas); pinta(); return diz(v, "Não coube na memória deste aparelho. Tente uma foto menor.") }
    pinta(); if (texto) diz(v, texto, semVolta ? null : () => { S = JSON.parse(antes); U = JSON.parse(telas); U.cli.folha = U.ofi.folha = null; novo = ""; BANCO.gravar(S); P.cli.chave = P.ofi.chave = ""; pinta(); diz(v, "Desfeito.") });
  }
  function ver(x) { vista = x; $("#palco").dataset.v = x; $$("#demo [data-v]").forEach(e => e.setAttribute("aria-pressed", e.dataset.v === x)) }
  const largo = matchMedia("(min-width:1180px)");
  async function copia(v, t, ok) { let deu = false; try { await navigator.clipboard.writeText(t); deu = true } catch (e) { const a = document.createElement("textarea"); a.value = t; document.body.append(a); a.select(); try { deu = document.execCommand("copy") } catch (x) {} a.remove() } diz(v, deu ? ok : "Não deu para copiar neste navegador.") }

  /* ---------- ações ---------- */
  const agAcha = i => S.agenda.find(a => a.id === i);
  function monta(d) { return Object.keys(d.it).map(t => ({ t, n: t === "outro" ? (d.outro || "").trim() || TIPOS.outro.n : d.it[t].n || TIPOS[t].n, v: valor(d.it[t].v), km: S.tabela[t].km, m: S.tabela[t].m })) }
  const A = {
    ir: (u, x, y, v) => { if (v === "ofi" && x === "lancar" && (u.feito || u.tela === "lancar")) { u.feito = ""; u.l = rascunho() } if (v === "ofi" && x !== "lancar") u.feito = ""; if (v === "cli" && x === "agendar" && u.tela !== "agendar") u.ag = { et: 1 }; if (v === "ofi" && x === "carros" && u.tela === "carros") u.car = ""; u.tela = x; u.folha = null },
    abre: (u, x, y, v) => { u.folha = { k: x, y }; if (x === "anotar") Object.assign(u.folha, { km: mil(carro(u.car).km), data: iso(), onde: "aqui", ts: [] }); if (x === "novocarro" && y === "lancar") u.folha.placa = /\d/.test(u.l.busca) ? u.l.busca.toUpperCase() : ""; if (x === "sugere") u.folha.dia = "" },
    fecha: u => { u.folha = null },
    trocacar: (u, x) => { u.car = x; u.folha = null; u.ag = { et: 1 }; u.filtro = "tudo"; u.leit = -1 },
    fhist: (u, x) => { u.filtro = x }, glista: (u, x) => { u.lista = !!x }, mes: (u, x) => { u.mes = +x }, vmeu: u => { u.folha.meu = !u.folha.meu },
    marcar: (u, x, y) => { const l = y ? y.split(",") : null; u.folha = null; u.tela = "agendar"; u.ag = { et: 2, novo: true, itens: l || [x] } },
    fplano: (u, x) => { u.plano = x }, subir: (u, x) => { u.tela = "hist"; u.sub = x; u.leit = -1 }, leit: (u, x) => { u.leit = +x }, maisl: u => { u.l.todos = true },
    tirakm: (u, x, y, v) => { muda(v, "Atualização apagada. Os prazos foram refeitos.", () => { const c = carro(u.car); c.kms = c.kms.filter(k => String(k.d) !== x); const l = c.kms.map(k => ({ d: k.d, km: k.km })).concat(servs(c.id).map(s => ({ d: s.data, km: s.km }))).sort((a, z) => z.km - a.km || z.d - a.d)[0]; c.km = l.km; c.kmEm = l.d; u.leit = -1 }); return 1 },
    orcplano: (u, x, y) => { u.l = rascunho(x, { modo: "orc" }); y.split(",").forEach(t => lit(u.l, t)); u.feito = ""; u.tela = "lancar" },
    outroag: u => { u.ag = { et: 1, novo: true } },
    passo: (u, x) => { u.ag.et = +x }, agt: (u, x) => { const l = u.ag.itens, i = l.indexOf(x); if (i < 0) l.push(x); else l.splice(i, 1) }, agmais: u => { u.ag.todos = true }, agd: (u, x) => { u.ag.dia = +x; u.ag.et = 3 }, agh: (u, x) => { u.ag.hora = x; u.ag.et = 4 },
    voltaag: u => { if (u.ag.et > 1) u.ag.et--; else u.ag = { et: 1 } },
    abremarca: (u, x, y) => { const o = y.startsWith("o:") && S.orcs.find(k => k.id === y.slice(2)); u.folha = { k: "marcah", y: x, orc: o ? o.id : "", ts: o ? o.itens.filter(i => i.sim).map(i => i.t) : y ? y.split(",") : [], dia: "", hora: "" } },
    mcar: (u, x) => { u.folha.y = x }, mts: (u, x) => { const l = u.folha.ts, i = l.indexOf(x); if (i < 0) l.push(x); else l.splice(i, 1) },
    marcaofi: (u, x, y, v) => { const f = u.folha, c = carro(f.y); if (ocupado(f.dia, f.hora)) { f.hora = ""; return } muda(v, "Horário marcado. " + c.dono + " já vê no app.", () => { S.agenda.push({ id: novoId(), carro: c.id, dia: f.dia, hora: f.hora, t: f.ts[0], itens: f.ts.length > 1 ? f.ts.slice() : null, orc: f.orc || "", obs: (f.obs || "").trim(), st: "confirmado", por: "ofi", em: Date.now() }); u.folha = null; if (u.tela === "hoje") u.aba = "dia"; mostraCli(c.id, "carro") }); return 1 },
    marcaorc: (u, x) => { const o = S.orcs.find(z => z.id === x); u.folha = null; u.tela = "agendar"; u.ag = { et: 2, novo: true, orc: x, itens: o.itens.filter(i => i.sim).map(i => i.t) } },
    junta: (u, x, y, v) => { muda(v, "Pronto, fica tudo na mesma ida.", () => { const a = agAcha(y), l = (a.itens || [a.t]).slice(); S.orcs.find(z => z.id === x).itens.filter(i => i.sim).forEach(i => { if (!l.includes(i.t)) l.push(i.t) }); a.itens = l.length > 1 ? l : null; a.t = l[0]; a.orc = x; u.folha = null }); return 1 },
    refaz: (u, x) => { const a = agAcha(x); u.tela = "agendar"; u.ag = { et: 2, novo: true, itens: (a.itens || [a.t]).slice(), obs: a.obs, orc: a.orc || "", de: x } },
    viu: (u, x, y, v) => { muda(v, "Aviso tirado da tela.", () => { agAcha(x).viu = true }); return 1 },
    remarca: (u, x) => { const a = agAcha(x); u.tela = "agendar"; u.ag = { et: 2, itens: (a.itens || [a.t]).slice(), obs: a.obs, orc: a.orc || "", rem: x } },
    agenda: (u, x, y, v) => { const g = u.ag; if (ocupado(g.dia, g.hora, g.rem)) { g.et = lotado(g.dia, g.rem) ? 2 : 3; pinta(); diz(v, "Esse horário acabou de ser ocupado. Escolha outro."); return 1 } muda(v, "Pedido enviado. A oficina vai responder.", () => { const n = { dia: g.dia, hora: g.hora, t: g.itens[0], itens: g.itens.length > 1 ? g.itens.slice() : null, orc: g.orc || "", por: "", obs: (g.obs || "").trim(), st: "pedido", em: Date.now() }; if (g.rem) Object.assign(agAcha(g.rem), n); else S.agenda.push(Object.assign({ id: novoId(), carro: u.car }, n)); if (g.de) agAcha(g.de).viu = true; u.ag = { et: 1 }; P.cli.chave = ""; U.ofi.tela === "hoje" && (U.ofi.aba = "esp") }); return 1 },
    aceita: (u, x, y, v) => { muda(v, "Horário confirmado.", () => { agAcha(x).st = "confirmado" }); return 1 },
    cancela: (u, x, y, v) => { muda(v, "Horário cancelado. A oficina foi avisada.", () => { const a = agAcha(x); a.visto = a.st === "pedido"; a.st = "cancelado"; a.mudou = Date.now(); u.ag = { et: 1 } }); return 1 },
    salvakm: (u, x, y, v) => { const f = u.folha, c = carro(u.car), k = f.km == null ? c.km : inteiro(f.km); if (k < c.km) { f.erro = "O último registro é " + mil(c.km) + " km. O número precisa ser igual ou maior."; return } if (k > 1999999 || k > c.km + 200000) { f.erro = "Confira o número, parece alto demais."; return } const dv = kmDuvida(c, k); if (dv && f.duvida !== k) { f.duvida = k; f.erro = dv + " Está certo mesmo?"; return } muda(v, "Km salvos. Os prazos foram refeitos.", () => { anotaKm(c, k, "cli"); u.folha = null; u.leit = -1 }); return 1 },
    orcit: (u, x, y) => { const i = S.orcs.find(o => o.id === x).itens[y]; i.sim = !i.sim; BANCO.gravar(S) },
    aprova: (u, x, y, v) => { muda(v, "Aprovado. A oficina já foi avisada.", () => { const o = S.orcs.find(z => z.id === x); o.st = "aprovado"; o.mudou = Date.now(); u.folha = { k: "aprovado", y: x } }); return 1 },
    recusa: (u, x, y, v) => { muda(v, "Tudo bem, ficou para depois.", () => { const o = S.orcs.find(z => z.id === x); o.st = "recusado"; o.mudou = Date.now(); u.folha = null }); return 1 },
    ft: (u, x) => { const l = u.folha.ts, i = l.indexOf(x); if (i < 0) l.push(x); else l.splice(i, 1); u.folha.erro = "" }, fo: (u, x) => { u.folha.onde = x },
    anota: (u, x, y, v) => {
      const f = u.folha, k = inteiro(f.km), t = new Date(f.data + "T12:00").getTime();
      f.erro = !f.ts.length ? "Escolha o que foi feito." : !k || k > 1999999 ? "Preencha a quilometragem do dia." : !t || t > Date.now() + DIA ? "Confira a data." : ""; if (f.erro) return;
      const dv = kmDuvida(carro(u.car), k); if (dv && f.duvida !== k) { f.duvida = k; f.erro = dv + " Está certo mesmo?"; return }
      const aqui = f.onde !== "fora"; muda(v, aqui ? "Anotado. Falta o OK da oficina." : "Anotado no seu histórico.", () => { S.servicos.push({ id: novoId(), carro: u.car, data: Math.min(t, Date.now()), km: k, itens: f.ts.map(t => ({ t, n: t === "outro" && (f.nome || "").trim() ? f.nome.trim() : TIPOS[t].n, v: valor(f["v_" + t]), km: S.tabela[t].km, m: S.tabela[t].m })), garantia: 0, obs: "", foto: "", st: aqui ? "pend" : "meu", em: Date.now() }); const c = carro(u.car); if (k > c.km) { c.km = k; c.kmEm = Math.min(t, Date.now()) } u.folha = null; u.tela = "hist"; u.sub = "serv"; u.filtro = "tudo" }); return 1
    },
    apaga: (u, x, y, v) => { muda(v, "Apagado.", () => { S.servicos = S.servicos.filter(s => s.id !== x); u.folha = null }); return 1 },
    copiatxt: (u, x, y, v, el) => { copia(v, decodeURIComponent(el.previousElementSibling.href.split("text=")[1]), "Texto copiado."); return 1 },
    aba: (u, x) => { u.aba = x },
    agok: (u, x, y, v) => { const a = agAcha(x); muda(v, "Confirmado com " + carro(a.carro).dono + ".", () => { a.st = "confirmado" }); return 1 },
    sdia: (u, x) => { u.folha.dia = +x; u.folha.hora = "" }, shora: (u, x) => { u.folha.hora = x },
    sugere: (u, x, y, v) => { const f = u.folha, a = agAcha(x); muda(v, "Sugestão enviada para " + carro(a.carro).dono + ".", () => { a.dia = f.dia; a.hora = f.hora; a.st = "sugerido"; u.folha = null }); return 1 },
    ocancela: (u, x, y, v) => { muda(v, "Desmarcado. O cliente foi avisado no app.", () => { const a = agAcha(x); a.st = "cancelado"; a.visto = true; a.por = "ofi"; a.viu = false; a.mot = (u.folha.mot || "").trim(); a.mudou = Date.now(); u.folha = null; mostraCli(a.carro, "carro") }); return 1 },
    chegou: (u, x, y, v) => { const a = agAcha(x); muda(v, "O carro de " + carro(a.carro).dono + " está na oficina.", () => { a.st = "chegou" }); return 1 },
    visto: (u, x, y, v) => { muda(v, "Tirado da lista.", () => { S[x].find(z => z.id === y).visto = true }); return 1 },
    darok: (u, x, y, v) => { const s = S.servicos.find(z => z.id === x); novo = x; muda(v, "OK dado. " + carro(s.carro).dono + " já vê no app.", () => { s.st = "ok"; mostraCli(s.carro, "hist") }); return 1 },
    naook: (u, x, y, v) => { muda(v, "Ficou só como anotação do cliente.", () => { S.servicos.find(s => s.id === x).st = "meu" }); return 1 },
    doorc: (u, x) => { const o = S.orcs.find(z => z.id === x), it = {}; let outro = ""; o.itens.filter(i => i.sim).forEach(i => { it[i.t] = { v: String(i.v).replace(".", ","), n: i.n }; if (i.t === "outro") outro = i.n }); u.l = rascunho(o.carro, { it, outro, orc: x }); u.feito = ""; u.tela = "lancar" },
    lancarag: (u, x) => { const a = agAcha(x); u.l = rascunho(a.carro); (a.itens || [a.t]).forEach(t => { lit(u.l, t); const i = doOrc(a.orc, t); if (i) { u.l.it[t] = { v: String(i.v).replace(".", ","), n: i.n }; if (t === "outro") u.l.outro = i.n } }); if (a.orc) u.l.orc = a.orc; u.feito = ""; u.tela = "lancar" },
    lancarcar: (u, x) => { u.l = rascunho(x); u.feito = ""; u.tela = "lancar" },
    chamou: (u, x, y, v) => { setTimeout(() => muda(v, "Marcado como chamado.", () => { S.chamados[x] = Date.now(); u.folha = null }), 60); return 1 },
    fcar: (u, x) => { u.filtro = x }, vecar: (u, x) => { u.car = x }, fechacar: u => { u.car = "" },
    vercli: (u, x) => { mostraCli(x, "carro"); if (vista !== "duo") ver("cliente") },
    modo: (u, x) => { u.l.modo = x; u.l.erro = "" }, lcar: (u, x) => { u.l = rascunho(x, { modo: u.l.modo, it: u.l.it, outro: u.l.outro }) }, tiracar: u => { u.l.car = ""; u.l.busca = ""; u.l.kmOk = false },
    lit: (u, x) => { lit(u.l, x); u.l.erro = "" }, gar: (u, x) => { u.l.gar = +x },
    kmok: u => { const k = inteiro(u.l.km), c = carro(u.l.car); u.l.erro = k < c.km ? "O último registro é " + mil(c.km) + " km. Se ele estava errado, corrija na ficha do carro." : k > 1999999 || k > c.km + 200000 ? "Confira os km, o número parece alto demais." : ""; const dv = !u.l.erro && kmDuvida(c, k); if (dv && u.l.duvida !== k) { u.l.duvida = k; u.l.erro = dv + " Se for isso mesmo, toque de novo em Está certo." } u.l.kmOk = !u.l.erro },
    conclui: (u, x, y, v) => {
      const d = u.l, c = carro(d.car); if (!Object.keys(d.it).length) { d.erro = "Marque pelo menos um serviço."; return fimErro() } if (!d.kmOk) { d.erro = "Confira a quilometragem no painel e toque em Está certo."; return fimErro() }
      const s = { id: novoId(), carro: c.id, data: Date.now(), km: inteiro(d.km), itens: monta(d), garantia: d.gar, obs: d.obs.trim(), foto: d.foto, st: "ok" }; novo = s.id;
      muda(v, "Serviço no histórico de " + c.dono + ".", () => { S.servicos.push(s); c.km = s.km; c.kmEm = s.data; if (d.orc) S.orcs.find(o => o.id === d.orc).st = "feito"; const a = S.agenda.find(z => z.carro === c.id && ehHoje(z.dia) && ["chegou", "confirmado"].includes(z.st)); if (a) a.st = "pronto"; u.l = rascunho(); u.feito = s.id; mostraCli(c.id, "hist") }); return 1
    },
    orcar: (u, x, y, v) => { const d = u.l, c = carro(d.car); if (!Object.keys(d.it).length) { d.erro = "Marque pelo menos um serviço."; return fimErro() } muda(v, "Orçamento enviado para " + c.dono + ".", () => { S.orcs.forEach(o => { if (o.carro === c.id && o.st === "enviado") o.st = "trocado" }); S.orcs.push({ id: novoId(), carro: c.id, em: Date.now(), st: "enviado", obs: d.obs.trim(), itens: monta(d).map(i => Object.assign(i, { sim: true })) }); u.l = rascunho(); u.tela = "hoje"; mostraCli(c.id, "carro") }); return 1 },
    outrol: u => { u.feito = ""; u.l = rascunho() },
    cadastra: (u, x, y, v) => {
      const f = u.folha, p = String(f.placa || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      f.erro = !/^[A-Z]{3}\d[A-Z0-9]\d\d$/.test(p) ? "A placa precisa ser como ABC1D23 ou ABC1234." : S.carros.some(c => c.placa === p) ? "Essa placa já está cadastrada." : !String(f.modelo || "").trim() ? "Escreva o modelo do carro." : !inteiro(f.km) || inteiro(f.km) > 1999999 ? "Preencha a quilometragem do painel." : !String(f.dono || "").trim() ? "Escreva o nome do dono." : ""; if (f.erro) return;
      const c = { id: novoId(), placa: p, dono: f.dono.trim(), modelo: f.modelo.trim(), ano: inteiro(f.ano) || "", km: inteiro(f.km), kmEm: Date.now(), kms: [{ d: Date.now(), km: inteiro(f.km), de: "ofi" }], tel: (f.tel || "").trim(), foto: f.foto || "" };
      muda(v, "Carro cadastrado.", () => { S.carros.unshift(c); u.folha = null; if (f.y === "lancar") u.l = rascunho(c.id, { modo: u.l.modo }); else if (f.y === "marcar") A.abremarca(u, c.id, ""); else { u.car = c.id; u.tela = "carros"; u.busca = ""; u.filtro = "todos" } }); return 1
    },
    salvacar: (u, x, y, v) => { const f = u.folha, c = carro(x), g = k => String(f[k] == null ? c[k] : f[k]).trim(); f.erro = !g("modelo") ? "Escreva o modelo do carro." : !g("dono") ? "Escreva o nome do dono." : !inteiro(g("km")) || inteiro(g("km")) > 1999999 ? "Confira a quilometragem." : ""; if (f.erro) return; muda(v, "Salvo.", () => { Object.assign(c, { modelo: g("modelo"), dono: g("dono"), tel: g("tel"), ano: inteiro(g("ano")) || "", }); const nk = inteiro(g("km")); if (nk !== c.km) { c.kms = (c.kms || []).filter(k => k.km < nk); anotaKm(c, nk, "ofi") } u.folha = null }); return 1 },
    excluicar: (u, x, y, v) => { muda(v, "Carro excluído, com o histórico.", () => { ["servicos", "orcs", "agenda"].forEach(k => { S[k] = S[k].filter(z => z.carro !== x) }); S.carros = S.carros.filter(c => c.id !== x); u.folha = null; u.car = ""; if (u.l.car === x) u.l = rascunho() }); return 1 },
    cor: (u, x) => { S.oficina.cor = x; BANCO.gravar(S) }, tira: (u, x, y, v) => { muda(v, x === "logo" ? "Logo tirada." : "Capa de exemplo de volta.", () => { S.oficina[x] = "" }); return 1 },
    tema: (u, x) => { tema(x) },
    copia: (u, x, y, v) => { copia(v, location.href.split("?")[0] + "?nome=" + encodeURIComponent(S.oficina.nome) + "&cor=" + S.oficina.cor.slice(1), "Link copiado, com o nome e a cor."); return 1 },
    zera: (u, x, y, v) => { muda(v, "Voltou para os exemplos do começo.", () => { S = exemplos(); U = inicioU(); P.cli.chave = P.ofi.chave = "" }); return 1 },
    desfaz: (u, x, y, v) => { const f = P[v].desfaz; clearTimeout(relogio[v]); P[v].toast.hidden = true; if (f) f(); return 1 }
  };
  function lit(d, t) { if (d.it[t]) delete d.it[t]; else d.it[t] = { v: S.tabela[t].v ? mil(S.tabela[t].v) : "" } }
  function mostraCli(car, tela) { Object.assign(U.cli, { car, tela, folha: null, ag: { et: 1 }, filtro: "tudo", sub: "serv", leit: -1 }) }
  function fimErro() { setTimeout(() => { const e = $("#ofi .corpo .erro"); if (e) e.scrollIntoView({ block: "center" }) }, 0) }
  function tema(x) { if (x) document.documentElement.dataset.theme = x; else delete document.documentElement.dataset.theme; try { x ? localStorage.setItem("rendelab-oficina-tema", x) : localStorage.removeItem("rendelab-oficina-tema") } catch (e) {} }

  document.addEventListener("click", e => {
    const d = e.target.closest("#demo button"); if (d) { if (d.dataset.v) ver(d.dataset.v); else { tema(getComputedStyle(document.documentElement).colorScheme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme:dark)").matches) ? "light" : "dark"); pinta("ofi") } return }
    const pane = e.target.closest(".pane"); if (!pane) return; const v = pane.id;
    if (e.target === P[v].veu) { U[v].folha = null; return pinta(v) }
    const a = e.target.closest("[data-a]"); if (!a || a.disabled) return; const { a: k, x, y } = a.dataset;
    const cont = a.closest(".folha,.nav,.corpo"); if (A[k](U[v], x, y, v, a) !== 1) pinta();
    if (cont && cont.isConnected) { const s = '[data-a="' + k + '"]', z = $$(s, cont).find(n => n.dataset.x === x && n.dataset.y === y); if (z && document.activeElement === document.body) z.focus({ preventScroll: true }) }
    marcaVolta();
    if (novo) setTimeout(() => { novo = "" }, 1500);
  });
  document.addEventListener("toggle", e => { const k = e.target.dataset && e.target.dataset.d; if (!k) return; const v = e.target.closest(".pane").id; if (k === "l.mais") U.ofi.l.mais = e.target.open; else U[v][k] = e.target.open }, true);
  document.addEventListener("keydown", e => {
    const aberto = ["cli", "ofi"].filter(v => U[v].folha); if (!aberto.length) return;
    if (e.key === "Escape") aberto.forEach(v => { U[v].folha = null; pinta(v) });
    if (e.key === "Tab") { const v = aberto.find(z => P[z].folha.contains(document.activeElement)); if (!v) return; const l = $$("button:not([disabled]),a,input,textarea", P[v].folha), i = l.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); l[l.length - 1].focus() } else if (!e.shiftKey && i === l.length - 1) { e.preventDefault(); l[0].focus() } }
  });
  document.addEventListener("focusin", e => { if (e.target.matches(".kmz input")) setTimeout(() => e.target.select(), 0) });
  document.addEventListener("input", e => {
    const i = e.target.dataset.i; if (!i) return; const v = e.target.closest(".pane").id, u = U[v], t = e.target.value;
    if (i === "busca") { u.busca = t; $("#achados").innerHTML = achados() }
    else if (i === "l.busca") { u.l.busca = t; $("#escolhe").innerHTML = escolhe() }
    else if (i === "l.km") { u.l.km = t; if (u.l.kmOk) { u.l.kmOk = false; const p = e.target.closest(".kmz"); p.classList.remove("ok"); const g = $(".tg", p); if (g) g.outerHTML = b("kmok", ic("check") + "Está certo", "bt") } }
    else if (i === "nome" || i === "tel") { S.oficina[i] = t; BANCO.gravar(S); cores(); pinta("cli") }
    else if (i === "cor") { S.oficina.cor = t; BANCO.gravar(S); cores(); pinta("cli") }
    else if (i.startsWith("t.")) { const [, k, c] = i.split("."); S.tabela[k][c] = c === "v" ? valor(t) : inteiro(t); BANCO.gravar(S); pinta("cli") }
    else if (i.startsWith("v.")) { u.l.it[i.slice(2)].v = t; $("#tot").textContent = rs(totD()) }
    else if (i.startsWith("f.")) { u.folha[i.slice(2)] = t; if (i === "f.txt") $("#zmsg").href = zapUrl(carro(u.folha.y).tel, t); if (i === "f.q") $("#marcaq").innerHTML = marcaQuem(t); if (i === "f.km" && u.folha.duvida) { u.folha.duvida = 0; u.folha.erro = ""; const e2 = $(".erro", P[v].folha), g = $("[data-a=salvakm],[data-a=anota]", P[v].folha); if (e2) e2.remove(); if (g) g.innerHTML = ic("check") + "Salvar" } }
    else if (i.startsWith("l.")) u.l[i.slice(2)] = t; else if (i.startsWith("ag.")) u.ag[i.slice(3)] = t;
  });
  document.addEventListener("change", e => {
    const alvo = e.target.dataset.foto, arq = e.target.files && e.target.files[0]; if (e.target.dataset.i === "cor") return pinta("ofi"); if (!alvo || !arq) return;
    const v = e.target.closest(".pane").id, x = e.target.dataset.x, im = new Image(), url = URL.createObjectURL(arq);
    im.onerror = () => { URL.revokeObjectURL(url); diz(v, "Não deu para abrir essa imagem. Tente outra.") };
    im.onload = () => {
      const m = alvo === "logo" ? 240 : 900, k = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); const d = c.toDataURL("image/jpeg", .74);
      if (alvo === "servico") { U.ofi.l.foto = d; return pinta("ofi") } if (alvo === "novo") { U.ofi.folha.foto = d; return pinta("ofi") }
      muda(v, "Foto trocada.", () => { if (alvo === "carro") carro(x).foto = d; else S.oficina[alvo] = d });
    }; im.src = url;
  });
  BANCO.aoMudarEmOutraJanela(n => { S = n; pinta() });
  setInterval(() => { if (!document.hidden && U.ofi.tela === "hoje" && !U.ofi.folha) pinta("ofi") }, MIN);   // o tempo de espera anda sozinho

  /* ---------- começo ---------- */
  try { const t = localStorage.getItem("rendelab-oficina-tema"); if (t) document.documentElement.dataset.theme = t } catch (e) {}
  const pedida = { cliente: "cliente", dono: "dono", oficina: "dono" }[q.get("vista")];
  if (pedida) document.body.classList.add("direto");
  $(".pefixo .fp").insertAdjacentHTML("beforeend", $("#marca-rendelab").innerHTML); $("#claro").innerHTML = ic("moon");
  ver(pedida || (largo.matches ? "duo" : "cliente"));
  largo.addEventListener("change", () => { if (!pedida) ver(largo.matches ? "duo" : vista === "duo" ? "cliente" : vista) });
  pinta();
  if ("serviceWorker" in navigator && window.isSecureContext && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
