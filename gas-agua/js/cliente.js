/* App do cliente */
(function () {
  let eu = Object.assign({ id: api.uuid(), nome: "", zap: "", ends: [], end: 0, sacola: [], cupom: "" }, guarda.ler("cliente", {}));
  const salva = () => guarda.gravar("cliente", eu); salva();
  const f = { tipo: "agora", dia: "", faixa: "", pag: "pix", troco: "", querTroco: false };
  let P = api.publico(), meus = [], C = api.conta(eu.id);
  const prod = id => P.produtos.find(p => p.id === id), preco = l => { const p = prod(l.pid); return l.modo === "novo" ? p.completo : p.preco };
  const nSac = () => eu.sacola.reduce((a, l) => a + l.qtd, 0), subtotal = () => api.reais(eu.sacola.reduce((a, l) => a + l.qtd * preco(l), 0)), cup = () => api.simular(eu.id, eu.sacola, eu.cupom), total = () => api.reais(subtotal() - cup().desc + P.loja.taxa);
  const nomeCupom = c => c === api.SELOS ? "Prêmio do cartão do gás" : c === "INDICOU" ? "Prêmio por indicar" : c === "INDICADO" ? "Presente de quem indicou" : C.cupons.filter(p => p.cod === c).map(p => p.titulo)[0] || c;
  Clube.liga({ eu: () => eu, conta: () => C, salva, entrou: id => { eu.id = id; atualiza(); eu.nome = C.dados.nome; eu.zap = C.dados.zap; if (!eu.ends.length) C.ends.forEach(e => { if (!eu.ends.some(x => linhaEnd(x) === linhaEnd(e))) eu.ends.push(e) }); salva() } });
  const abertos = () => meus.filter(p => !["entregue", "cancelado"].includes(p.st)), end = () => eu.ends[eu.end] || eu.ends[0];
  const fundo = p => p.cat;
  function atualiza() {
    P = api.publico(); C = api.conta(eu.id); meus = api.doCliente(eu.id); const n = eu.sacola.length;
    eu.sacola = eu.sacola.filter(l => prod(l.pid) && prod(l.pid).on && l.qtd > 0); if (eu.sacola.length !== n) salva();
    Avisos.confere(eu.id, a => ir(["promo", "premio"].includes(a.tipo) ? "beneficios" : "pedidos"));
  }

  /* ---------- pedir ---------- */
  function pintaPedir() {
    document.body.classList.toggle("noite", !P.aberta);
    $("#aberto").innerHTML = P.aberta ? "Aberto, chega em até " + P.loja.prazo + " min" : "Fechado agora, dá para agendar"; $("#dot").classList.toggle("off", !P.aberta); $("#nomeLoja").textContent = P.loja.nome;
    const a = abertos()[0], ult = meus.find(p => p.st === "entregue"), e = end(), gas = Clube.avisoGas();
    $("#pedir").innerHTML = '<button class="onde" data-a="enderecos"><span class="bol">' + ico("pin", 19) + "</span><span><small>" + (e ? "Entregar em " + esc(e.rotulo) : "Onde vamos entregar?") + "</small><b>" + (e ? esc(linhaEnd(e)) : "Colocar meu endereço") + "</b></span>" + ico("chevronRight", 18) + "</button>" +
      (a ? '<button class="andando" data-a="ir" data-v="pedidos"><span class="bol gira">' + ico(a.st === "rota" ? "bike" : "clock", 21) + "</span><span><small>Pedido " + a.num + "</small><b>" + STATUS[a.st] + "</b></span><em>Acompanhar</em></button>"
        : gas ? gas : ult ? '<div class="sempre"><span><small>O de sempre?</small><b>' + esc(resumo(ult)) + '</b></span><button class="mini" data-a="denovo" data-id="' + ult.id + '">' + ico("repeat", 17) + "Pedir de novo</button></div>" : "") +
      Clube.faixa() + '<h2>O que está faltando aí?</h2><div class="vitrine">' + P.produtos.map(p => {
        const q = eu.sacola.filter(l => l.pid === p.id).reduce((s, l) => s + l.qtd, 0);
        return '<div class="prod ' + fundo(p) + (p.on ? "" : " esgot") + '"><button class="ver" data-a="ficha" data-id="' + esc(p.id) + '"><span class="f"><img src="' + esc(p.img) + '" alt=""></span><b>' + esc(p.nome) + "</b><small>" + esc(p.obs) + '</small><span class="p">' + (p.on ? (p.vasilhame ? "<i>troca</i> " : "") + fmt(p.preco) : "Sem estoque hoje") + "</span></button>" + (p.on ? (q ? '<b class="tem">' + q + "</b>" : "") + '<button class="soma" data-a="ficha" data-id="' + esc(p.id) + '" aria-label="Escolher ' + esc(p.nome) + '">' + ico("plus", 22) + "</button>" : "") + "</div>" }).join("") + "</div>" +
      '<p class="leg">Gás e água vão juntos na mesma entrega' + (P.loja.taxa ? ", com taxa de " + fmt(P.loja.taxa) : ", sem taxa") + ". Fotos ilustrativas.</p>" + linhaInstalar();
    Clube.ligaFaixa();
  }
  function pintaVerSacola() {
    $("#verSacola").hidden = !nSac() || !["pedir", "beneficios"].includes(tela); $("#verSacola").innerHTML = "<span><b>" + nSac() + "</b> " + (nSac() === 1 ? "item" : "itens") + " na sacola</span><strong>" + fmt(subtotal()) + "</strong>" + ico("chevronRight", 18);
  }

  function ficha(b) {
    const p = prod(b.dataset.id); if (!p) return; if (!p.on) return toast(p.nome + " está sem estoque hoje.");
    let q = 1, modo = p.vasilhame ? "" : "fardo";
    const op = (m, t, s, v) => '<button class="escolha" data-m="' + m + '" aria-pressed="false"><i></i><span><b>' + t + "</b><small>" + s + "</small></span><strong>" + fmt(v) + "</strong></button>";
    abrir('<div class="heroi ' + fundo(p) + '"><img src="' + esc(p.img) + '" alt=""></div><h2>' + esc(p.nome) + '</h2><p class="sub">' + esc(p.obs) + "</p>" +
      (p.vasilhame ? '<p class="perg" id="perg">Você tem ' + (p.vasilhame === "galão" ? "o galão vazio" : "o " + esc(p.vasilhame) + " vazio") + ' para trocar?</p><div class="escolhas">' + op("troca", "Tenho, é só trocar", "O entregador leva o vazio", p.preco) + op("novo", "Não tenho", "Vai cheio, com " + esc(p.vasilhame) + " novo", p.completo) + "</div>" : "") +
      '<div class="rod"><div class="step"><button class="mm" data-q="-1" aria-label="Menos um">' + ico("minus", 20) + '</button><span class="qt" aria-live="polite">1</span><button class="mm" data-q="1" aria-label="Mais um">' + ico("plus", 20) + '</button></div><button class="btn" id="add"></button></div>', p.nome);
    const F = $("#folha"), upd = () => { F.querySelector(".qt").textContent = q; $("#add").textContent = modo ? "Colocar · " + fmt((modo === "novo" ? p.completo : p.preco) * q) : "Colocar na sacola" }; upd();
    F.querySelectorAll("[data-m]").forEach(x => x.onclick = () => { modo = x.dataset.m; F.querySelectorAll("[data-m]").forEach(y => { y.classList.toggle("on", y === x); y.setAttribute("aria-pressed", y === x) }); upd() });
    F.querySelectorAll("[data-q]").forEach(x => x.onclick = () => { q = Math.min(api.MAX_QTD, Math.max(1, q + +x.dataset.q)); upd() });
    $("#add").onclick = () => { if (!modo) { const g = $("#perg"); g.classList.remove("falta"); void g.offsetWidth; g.classList.add("falta"); return toast("Diga se tem o vasilhame vazio.") } const l = eu.sacola.find(x => x.pid === p.id && x.modo === modo); l ? l.qtd = Math.min(api.MAX_QTD, l.qtd + q) : eu.sacola.push({ pid: p.id, modo, qtd: q }); salva(); fechar(); pintaTudo(); toast(q + "x " + p.nome + " na sacola") };
  }

  /* ---------- sacola e fechamento ---------- */
  const chip = (g, v, t, on, extra) => '<button class="op' + (on ? " on" : "") + '" data-a="campo" data-g="' + g + '" data-v="' + esc(v) + '" aria-pressed="' + !!on + '"' + (extra || "") + ">" + t + "</button>";
  function pintaSacola() {
    if (!eu.sacola.length) { $("#sacola").innerHTML = '<div class="card vazio">' + ico("sacola", 40) + '<b>Sua sacola está vazia</b><p>Escolha o gás ou a água e volte aqui.</p><button class="btn" data-a="ir" data-v="pedir">Escolher agora</button></div>'; $("#rodape").hidden = true; return }
    if (!P.aberta) f.tipo = "agendado"; let d = P.agenda.find(x => x.dia === f.dia) || P.agenda[0]; if (d) { f.dia = d.dia; if (!d.faixas.includes(f.faixa)) f.faixa = d.faixas[0] }
    if (!P.loja.pagam[f.pag]) f.pag = Object.keys(P.loja.pagam).find(k => P.loja.pagam[k]); const troco = valor(f.troco), t = total(), S = cup();
    $("#sacola").innerHTML = '<div class="card">' + eu.sacola.map((l, i) => { const p = prod(l.pid); return '<div class="linha"><span class="mf ' + fundo(p) + '"><img src="' + esc(p.img) + '" alt=""></span><span class="n"><b>' + esc(p.nome) + "</b><small>" + MODOS[l.modo] + "</small><strong>" + fmt(l.qtd * preco(l)) + '</strong></span><span class="step"><button class="mm" data-a="qtd" data-i="' + i + '" data-d="-1" aria-label="Menos um">' + ico(l.qtd > 1 ? "minus" : "trash", 18) + '</button><span class="qt">' + l.qtd + '</span><button class="mm" data-a="qtd" data-i="' + i + '" data-d="1" aria-label="Mais um">' + ico("plus", 18) + "</button></span></div>" }).join("") + '<button class="lnk" data-a="ir" data-v="pedir">Colocar mais itens</button></div>' +
      '<div class="card"><h3>Onde entregar</h3>' + (eu.ends.length ? '<div class="escolhas">' + eu.ends.map((e, i) => '<button class="escolha' + (i === eu.end ? " on" : "") + '" data-a="usaEnd" data-i="' + i + '" aria-pressed="' + (i === eu.end) + '"><i></i><span><b>' + esc(e.rotulo) + "</b><small>" + esc(linhaEnd(e)) + "</small></span></button>").join("") + "</div>" : '<button class="btn sec" data-a="novoEnd">' + ico("plus", 18) + "Colocar endereço</button>") + (eu.ends.length ? '<button class="lnk" data-a="novoEnd">Outro endereço</button>' : "") + "</div>" +
      '<div class="card"><h3>Quando</h3><div class="ops">' + chip("tipo", "agora", "Agora, até " + P.loja.prazo + " min", f.tipo === "agora", P.aberta ? "" : " disabled") + chip("tipo", "agendado", "Agendar", f.tipo === "agendado") + "</div>" + (f.tipo === "agendado" ? (d ? '<label>Dia</label><div class="ops rola">' + P.agenda.map(x => chip("dia", x.dia, nomeDia(x.dia), x.dia === f.dia)).join("") + '</div><label>Período</label><div class="ops">' + d.faixas.map(k => chip("faixa", k, api.FAIXAS[k].nome + ", " + api.FAIXAS[k].ini + "h às " + api.FAIXAS[k].fim + "h", k === f.faixa)).join("") + "</div>" : '<p class="erro">Sem horário para agendar nesta semana.</p>') : "") + "</div>" +
      '<div class="card"><h3>Pagamento na entrega</h3><div class="ops">' + Object.entries({ pix: "Pix", dinheiro: "Dinheiro", cartao: "Cartão" }).filter(([k]) => P.loja.pagam[k]).map(([k, n]) => chip("pag", k, ico({ pix: "pix", dinheiro: "cash", cartao: "card" }[k], 18) + n, f.pag === k)).join("") + "</div>" + (f.pag === "dinheiro" ? '<label>Precisa de troco?</label><div class="ops">' + chip("querTroco", "", "Não", !f.querTroco) + chip("querTroco", "1", "Sim", f.querTroco) + "</div>" + (f.querTroco ? '<label for="troco">Vai pagar com quanto?</label><input id="troco" data-c="troco" inputmode="decimal" maxlength="9" placeholder="Ex.: 200" value="' + esc(f.troco) + '"><p class="aviso" id="avTroco">' + (troco >= t ? "O entregador leva " + fmt(troco - t) + " de troco." : "") + "</p>" : "") : "") + "</div>" +
      '<div class="card"><h3>Cupom</h3>' + (eu.cupom ? '<div class="linha"><span class="bol">' + ico("cupom", 21) + '</span><span class="n"><b>' + esc(nomeCupom(eu.cupom)) + "</b><small" + (S.erro ? ' class="erro"' : "") + ">" + (S.erro ? msgErro(S.erro) : "Desconto de " + fmt(S.desc)) + '</small></span><button class="lnk" data-a="tiraCupom">Tirar</button></div>' : '<form id="fCupom" class="junto"><label class="so" for="cupom">Código do cupom</label><input id="cupom" maxlength="15" autocapitalize="characters" autocomplete="off" placeholder="Código do cupom"><button class="mini sec">Aplicar</button></form>' + (C.cupons.some(p => !p.usado) || C.selos >= C.fidel.meta ? '<button class="lnk" data-a="ir" data-v="beneficios">Ver meus cupons</button>' : "")) + "</div>" +
      (C.dados ? '<div class="card"><h3>Quem recebe</h3><div class="linha"><span class="bol">' + ico("user", 20) + '</span><span class="n"><b>' + esc(C.dados.nome) + "</b><small>" + esc(telBonito(C.dados.zap)) + '</small></span><button class="lnk" data-a="dados">Editar</button></div></div>' : "") +
      '<div class="card fecho"><p><span>Itens</span><span>' + fmt(subtotal()) + "</span></p>" + (S.desc ? '<p class="menos"><span>Desconto</span><span>− ' + fmt(S.desc) + "</span></p>" : "") + "<p><span>Entrega</span><span>" + (P.loja.taxa ? fmt(P.loja.taxa) : "Grátis") + "</span></p></div>";
    const falta = !end() ? "Colocar endereço" : !C.dados ? "Continuar" : "Fazer pedido";
    $("#rodape").innerHTML = '<div><span><small>Total' + (S.desc ? " com desconto" : "") + "</small><strong>" + fmt(t) + '</strong></span><button class="btn" id="enviar" data-a="enviar">' + falta + "</button></div>";
    if ($("#fCupom")) $("#fCupom").onsubmit = e => { e.preventDefault(); const c = $("#cupom").value.trim().toUpperCase(); if (!c) return $("#cupom").focus(); const r = api.simular(eu.id, eu.sacola, c); if (r.erro && !r.erro.startsWith("MIN:")) return toast(msgErro(r.erro)); eu.cupom = c; salva(); pintaTudo(true) };
  }
  function enviar(b) {
    if (!end()) { toast("Coloque o endereço da entrega."); return novoEnd() }
    if (f.pag === "dinheiro" && f.querTroco && valor(f.troco) < total()) { $("#troco").focus(); return toast(ERROS.TROCO) }
    if (!C.dados) return Clube.cadastro(() => toast("Tudo pronto. Confira e faça o pedido."));
    const S = cup();
    b.disabled = true;
    const r = tenta(() => api.criar({ cliente: eu.id, end: end(), itens: eu.sacola, cupom: S.desc ? eu.cupom : "", total: total(), quando: f.tipo === "agora" ? { tipo: "agora" } : { tipo: "agendado", dia: f.dia, faixa: f.faixa }, pag: { tipo: f.pag, troco: f.pag === "dinheiro" && f.querTroco ? valor(f.troco) : 0 } }));
    if (!r) { b.disabled = false; return }
    eu.sacola = []; if (S.desc) eu.cupom = ""; f.troco = ""; f.querTroco = false; salva(); ir("pedidos");
    abrir('<div class="centro"><div class="okk">' + ico("check", 38) + "</div><h2>Pedido " + r.num + ' feito!</h2><p class="sub">' + (f.tipo === "agora" ? "A distribuidora já recebeu. Acompanhe por aqui." : "Ficou agendado para " + nomeDia(f.dia) + ", " + api.FAIXAS[f.faixa].nome.toLowerCase() + ".") + "</p>" + (r.codigo ? '<div class="cod"><small>Código da entrega</small><b>' + r.codigo + "</b><p>Fale para o entregador só quando ele chegar.</p></div>" : "") + '</div><button class="btn" data-a="fechar">Acompanhar pedido</button>', "Pedido feito");
  }

  /* ---------- pedidos ---------- */
  function passos(p) { const n = { novo: 0, separado: 1, rota: 2, entregue: 3 }[p.st]; return '<div class="passos">' + ["Recebido", "Separado", "Na rua", "Entregue"].map((t, i) => '<span class="' + (i <= n ? "on" : "") + (i === n && n < 3 ? " agora" : "") + '"><i></i>' + t + "</span>").join("") + "</div>" }
  function pintaPedidos() {
    Mapa.limpa(); const ab = abertos(), fe = meus.filter(p => !ab.includes(p));
    if (!meus.length) { $("#pedidos").innerHTML = '<div class="card vazio">' + ico("history", 40) + '<b>Nenhum pedido ainda</b><p>Quando você pedir, a entrega aparece aqui.</p><button class="btn" data-a="ir" data-v="pedir">Fazer um pedido</button></div>'; return }
    const mapaDe = ab.find(p => p.st === "rota");
    $("#pedidos").innerHTML = ab.map(p => '<div class="card ped"><div class="topo"><b>Pedido ' + p.num + '</b><span class="st ' + p.st + '">' + STATUS[p.st] + "</span></div>" + (p.quando.tipo === "agendado" ? '<p class="aviso">Agendado para ' + quandoTxt(p.quando) + "</p>" : "") + (p === mapaDe ? '<div class="mapa" id="mapa"></div>' : "") + passos(p) +
      (p.entNome ? '<div class="quemvem"><span class="bol">' + esc(p.entNome[0]) + "</span><span><small>Quem leva</small><b>" + esc(p.entNome) + "</b></span></div>" : "") + (p.codigo ? '<div class="cod"><small>Código da entrega</small><b>' + p.codigo + "</b><p>Fale para o entregador só quando ele chegar.</p></div>" : "") + detalhes(p) +
      (p.st === "novo" || p.st === "separado" ? '<button class="lnk perigo" data-a="cancela" data-id="' + p.id + '">Cancelar pedido</button>' : "") + "</div>").join("") +
      (fe.length ? "<h2>Já pedi</h2>" + fe.slice(0, 12).map(p => '<div class="card ped"><div class="topo"><b>' + esc(resumo(p)) + '</b><span class="st ' + p.st + '">' + STATUS[p.st] + '</span></div><p class="aviso">' + new Date(p.criado).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + ", " + fmt(p.total) + ", " + paga(p) + "</p>" + (p.st === "entregue" ? (p.nota ? '<p class="nota">' + estrelas(p.nota.n) + " Obrigado!</p>" : '<button class="btn sec" data-a="avalia" data-id="' + p.id + '">' + ico("star", 18) + "Avaliar entrega</button>") : "") + '<button class="mini" data-a="denovo" data-id="' + p.id + '">' + ico("repeat", 17) + "Pedir de novo</button></div>").join("") : "");
    if (mapaDe && tela === "pedidos") Mapa.monta($("#mapa"), mapaDe, P.loja);
  }
  const detalhes = p => '<details><summary>Ver o pedido<span>' + fmt(p.total) + "</span></summary>" + p.itens.map(i => "<p><span>" + i.qtd + "x " + esc(i.nome) + "<small>" + MODOS[i.modo] + "</small></span><span>" + fmt(i.qtd * i.preco) + "</span></p>").join("") + (p.desc ? "<p><span>Desconto<small>" + esc(p.cupom === api.SELOS ? "Cartão do gás" : p.cupom) + "</small></span><span>− " + fmt(p.desc) + "</span></p>" : "") + "<p><span>" + paga(p) + (p.pag.troco ? "<small>Troco para " + fmt(p.pag.troco) + "</small>" : "") + "</span></p><p><span>" + esc(linhaEnd(p.end)) + (p.end.ref ? "<small>" + esc(p.end.ref) + "</small>" : "") + "</span></p></details>";
  function denovo(b) {
    const p = meus.find(x => x.id === b.dataset.id); if (!p) return; const fora = []; eu.sacola = [];
    p.itens.forEach(i => { const x = prod(i.pid); x && x.on ? eu.sacola.push({ pid: i.pid, modo: x.vasilhame ? (i.modo === "novo" ? "novo" : "troca") : "fardo", qtd: i.qtd }) : fora.push(i.nome) }); salva();
    if (!eu.sacola.length) return toast("Esses itens estão sem estoque hoje."); ir("sacola"); toast(fora.length ? "Sem estoque hoje: " + fora.join(", ") : "Tudo na sacola. Confira e envie.");
  }
  function avalia(b) {
    const id = b.dataset.id; let n = 0; const tags = new Set();
    abrir('<div class="centro"><h2>Como foi a entrega?</h2><div class="stars">' + [1, 2, 3, 4, 5].map(i => '<button data-n="' + i + '" aria-label="' + i + ' de 5">★</button>').join("") + '</div></div><div class="ops meio">' + ["Chegou rápido", "Entregador educado", "Preço justo", "Fácil de pedir"].map(t => '<button class="op" data-t="' + t + '">' + t + "</button>").join("") + '</div><label for="cmt">Quer contar mais? (opcional)</label><textarea id="cmt" rows="2" maxlength="200"></textarea><button class="btn" id="mandaNota" disabled>Enviar avaliação</button>', "Avaliar entrega");
    $$("#folha [data-n]").forEach(x => x.onclick = () => { n = +x.dataset.n; $$("#folha [data-n]").forEach(y => y.classList.toggle("on", +y.dataset.n <= n)); $("#mandaNota").disabled = false });
    $$("#folha [data-t]").forEach(x => x.onclick = () => { const t = x.dataset.t; tags.has(t) ? tags.delete(t) : tags.add(t); x.classList.toggle("on", tags.has(t)) });
    $("#mandaNota").onclick = () => { if (tenta(() => api.avaliar(eu.id, id, n, [...tags], $("#cmt").value), "Obrigado pela avaliação!")) fechar() };
  }

  /* ---------- conta e endereços ---------- */
  function pintaConta() {
    const c = C.dados, op = (a, ic, t, s, x) => '<button class="linha opc" data-a="' + a + '"' + (x || "") + '><span class="bol">' + ico(ic, 20) + '</span><span class="n"><b>' + t + "</b>" + (s ? "<small>" + s + "</small>" : "") + "</span>" + ico("chevronRight", 18) + "</button>";
    $("#conta").innerHTML = '<div class="card ola"><span class="n"><small>Olá' + (c ? "," : "!") + "</small><b>" + (c ? esc(c.nome) : "Entre para pedir mais rápido") + "</b></span>" + (c ? '<button class="mini" data-a="dados">Editar</button>' : '<button class="mini" data-a="entrar">Entrar</button>') + "</div>" +
      '<div class="card lista">' + op("avisos", "bell", "Avisos", "") + (C.ind.on ? op("indique", "amigos", "Indique e ganhe " + quanto({ valor: C.ind.valor }), c && C.ind.premios ? "Você tem prêmio para usar" : "Seu amigo ganha também") : "") + op("enderecos", "pin", "Endereços", eu.ends.length ? esc(linhaEnd(end())) : "Nenhum salvo") + op("ir", "presente", "Cupons e selos", C.dados && C.fidel.on ? Math.min(C.selos, C.fidel.meta) + " de " + C.fidel.meta + " selos" : "", ' data-v="beneficios"') + op("lembrete", "flame", "Lembrete do gás", c && c.lemb ? "Ligado" : "Desligado") +
      '<div class="linha opc"><span class="bol">' + ico("cupom", 20) + '</span><span class="n"><b>Receber promoções</b></span><button class="sw' + (c && c.promo ? " on" : "") + '" role="switch" aria-checked="' + !!(c && c.promo) + '" aria-label="Receber promoções" data-a="querPromo"></button></div></div>' +
      '<div class="card lista">' + op("zap", "whatsapp", "Falar com a distribuidora", "") + op("duvidas", "recibo", "Dúvidas", "") + op("sobre", "info", "Sobre o app", "") + (semInstalar() ? "" : op("instalar", "phone", "Colocar na tela inicial", "")) + (c ? op("sair", "sair", "Sair", "") : "") + "</div>";
  }
  function enderecos() {
    if (!eu.ends.length) return novoEnd();
    abrir('<h2>Onde vamos entregar?</h2><div class="escolhas">' + eu.ends.map((e, i) => '<div class="end-op"><button class="escolha' + (i === eu.end ? " on" : "") + '" data-e="' + i + '" aria-pressed="' + (i === eu.end) + '"><i></i><span><b>' + esc(e.rotulo) + "</b><small>" + esc(linhaEnd(e)) + '</small></span></button><button class="lnk" data-a="novoEnd" data-i="' + i + '">Editar</button></div>').join("") + '</div><button class="btn sec" data-a="novoEnd">' + ico("plus", 18) + "Outro endereço</button>", "Endereços");
    $$("#folha [data-e]").forEach(b => b.onclick = () => { eu.end = +b.dataset.e; salva(); fechar(); pintaTudo(true) });
  }
  function duvidas() {
    const q = [["Posso pedir gás e água juntos?", "Pode. Vai tudo na mesma entrega" + (P.loja.taxa ? "." : ", sem taxa.")], ["Não tenho o vasilhame vazio. E agora?", "Ao escolher o produto, toque em Não tenho. Ele vai cheio, com vasilhame novo, e o preço já aparece na hora."], ["Como eu pago?", "Na entrega: " + Object.keys(P.loja.pagam).filter(k => P.loja.pagam[k]).map(k => api.PAGAMENTOS[k].toLowerCase().replace(" na entrega", "")).join(", ") + "." + (P.loja.pagam.dinheiro ? " Se precisar de troco, avise no pedido." : "")], ["Para que serve o código da entrega?", "É a sua segurança. Só passe os 4 números quando o entregador chegar com o pedido."], ["Posso cancelar?", "Pode, em Pedidos, enquanto o entregador não tiver saído."]];
    abrir("<h2>Dúvidas</h2>" + q.map(([a, b]) => "<details><summary>" + a + ico("chevronRight", 18) + '</summary><p class="sub">' + b + "</p></details>").join("") + '<button class="btn zap" data-a="zap">' + ico("whatsapp", 20) + "Falar com a distribuidora</button>", "Dúvidas");
  }
  const zera = () => { eu = { id: api.uuid(), nome: "", zap: "", ends: [], end: 0, sacola: [], cupom: "" }; salva(); fechar(); pintaTudo(true) };
  function sair() { abrir('<h2>Sair da conta?</h2><p class="sub">Seus pedidos e selos ficam guardados. Entre com o mesmo número para ver de novo.</p><button class="btn" id="simS">Sair</button><button class="btn sec" data-a="fechar">Voltar</button>', "Sair"); $("#simS").onclick = zera }
  const EXEMPLO = { Casa: "Ex.: casa 2, fundos", Apartamento: "Ex.: bloco B, apto 302", Condomínio: "Ex.: Cond. Sol, casa 14", Comércio: "Ex.: loja 3, Padaria Sol" };
  function novoEnd(b) {
    const i = b && b.dataset && b.dataset.i !== undefined ? +b.dataset.i : -1, e = eu.ends[i] || { rotulo: eu.ends.some(x => x.rotulo === "Casa") ? "Trabalho" : "Casa", rua: "", num: "", bairro: "", ref: "" }; let rot = e.rotulo, local = e.local || "Casa", coord = e.coord || null, mapa = null;
    const grupo = (g, l) => '<div class="ops" data-g="' + g + '">' + l.map(r => '<button type="button" class="op" data-v="' + r + '">' + r + "</button>").join("") + "</div>";
    abrir("<h2>" + (i < 0 ? "Novo endereço" : "Editar endereço") + '</h2><button type="button" class="geo" id="geo"><span class="bol">' + ico("navigation", 20) + '</span><span class="n"><b>Usar minha localização</b><small id="geoT">' + (coord ? "Ponto marcado no mapa" : "Preenche rua e bairro para você") + '</small></span></button><div id="geoM" hidden></div><form id="fe" novalidate><label for="rua">Rua</label><input id="rua" maxlength="80" autocomplete="address-line1" placeholder="Ex.: Rua do Coqueiral" value="' + esc(e.rua) + '"><div class="dupla"><div><label for="num">Número</label><input id="num" maxlength="12" placeholder="Ex.: 245" value="' + esc(e.num) + '"></div><div><label for="bai">Bairro</label><input id="bai" list="bairros" maxlength="40" placeholder="Ex.: Janga" value="' + esc(e.bairro) + '"><datalist id="bairros">' + Object.keys(api.BAIRROS).map(x => '<option value="' + x + '">').join("") + '</datalist></div></div><p class="rotulo">Que lugar é esse?</p>' + grupo("local", api.LOCAIS) + '<label for="compl" id="lCompl">Complemento</label><input id="compl" maxlength="60" value="' + esc(e.compl || "") + '"><label for="ref">Ponto de referência (opcional)</label><input id="ref" maxlength="120" placeholder="Ex.: portão cinza, perto da padaria" value="' + esc(e.ref) + '"><p class="rotulo">Salvar como</p>' + grupo("rot", ["Casa", "Trabalho", "Outro"]) + '<button class="btn">Salvar endereço</button></form>' + (i >= 0 ? '<button class="lnk perigo" id="tiraEnd">Remover endereço</button>' : ""), "Endereço");
    const marca = () => { $$("#fe [data-g] .op").forEach(x => { const on = x.dataset.v === (x.parentNode.dataset.g === "rot" ? rot : local); x.classList.toggle("on", on); x.setAttribute("aria-pressed", on) }); $("#compl").placeholder = EXEMPLO[local]; $("#lCompl").textContent = "Complemento" + (["Casa", "Comércio"].includes(local) ? " (opcional)" : "") }; marca();
    $$("#fe [data-g] .op").forEach(x => x.onclick = () => { if (x.parentNode.dataset.g === "rot") rot = x.dataset.v; else local = x.dataset.v; marca() });

    /* localização: o ponto vem do celular; o nome da rua vem do OpenStreetMap */
    const diz = t => { if ($("#geoT")) $("#geoT").textContent = t };
    async function nomeia() {
      diz("Procurando a rua...");
      try {
        const r = await fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=pt-BR&lat=" + coord[0].toFixed(6) + "&lon=" + coord[1].toFixed(6), { referrerPolicy: "strict-origin-when-cross-origin" }), a = r.ok ? (await r.json()).address || {} : {}; if (!$("#rua")) return;
        const rua = a.road || a.pedestrian || a.residential || "", bai = a.suburb || a.neighbourhood || a.quarter || a.city_district || ""; if (rua) $("#rua").value = rua.slice(0, 80); if (bai) $("#bai").value = bai.slice(0, 40); if (a.house_number) $("#num").value = String(a.house_number).slice(0, 12);
        diz(rua ? "Confira a rua e coloque o número" : "Ponto marcado. Escreva o nome da rua"); if (!$("#num").value) $("#num").focus({ preventScroll: true });
      } catch (x) { diz("Ponto marcado. Escreva o nome da rua") }
    }
    function mostraMapa() {
      const m = $("#geoM"); if (!m || typeof L === "undefined" || !/^https?:$/.test(location.protocol)) return; m.hidden = false; if (mapa) { mapa.remove(); mapa = null } m.innerHTML = '<div class="folhas"></div><p>Arraste o pino se precisar ajustar</p>';
      mapa = L.map(m.firstChild, { zoomControl: false, scrollWheelZoom: false }).setView(coord, 17); mapa.attributionControl.setPrefix(false); L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© colaboradores do OpenStreetMap" }).addTo(mapa);
      const p = L.marker(coord, { draggable: true, icon: L.divIcon({ className: "", html: '<span class="pino solto casa">' + ico("home", 18) + "</span>", iconSize: [38, 38], iconAnchor: [19, 19] }) }).addTo(mapa); p.on("dragend", () => { const c = p.getLatLng(); coord = [c.lat, c.lng]; nomeia() });
    }
    $("#geo").onclick = () => {
      if (!navigator.geolocation) return toast("Este navegador não mostra a localização."); diz("Procurando você..."); $("#geo").disabled = true;
      navigator.geolocation.getCurrentPosition(p => { if (!$("#geo")) return; $("#geo").disabled = false; coord = [p.coords.latitude, p.coords.longitude]; mostraMapa(); nomeia(); if (p.coords.accuracy > 150) toast("A localização está aproximada. Ajuste o pino no mapa.") },
        x => { if (!$("#geo")) return; $("#geo").disabled = false; diz("Preenche rua e bairro para você"); toast(x.code === 1 ? "Você não liberou a localização. Pode escrever o endereço." : "Não achei sua localização. Ligue o GPS ou escreva o endereço.") }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
    };
    $("#fe").onsubmit = ev => {
      ev.preventDefault(); const rua = $("#rua").value; if (i >= 0 && coord === e.coord && (rua !== e.rua || $("#num").value !== e.num || $("#bai").value !== e.bairro)) coord = null;   // mudou a rua na mão: o ponto antigo não vale mais
      const n = tenta(() => api.endereco({ rotulo: rot, rua, num: $("#num").value, bairro: $("#bai").value, ref: $("#ref").value, local, compl: $("#compl").value, coord })); if (!n) return; if (i < 0) { eu.ends.push(n); eu.end = eu.ends.length - 1 } else eu.ends[i] = n; salva(); fechar(); pintaTudo(true); toast("Endereço salvo.") };
    if ($("#tiraEnd")) $("#tiraEnd").onclick = () => { eu.ends.splice(i, 1); eu.end = 0; salva(); fechar(); pintaTudo(true) };
  }
  /* sobre o app: textos de exemplo, para revisar com um advogado antes do uso de verdade */
  const TEXTOS = {
    priv: ["Política de privacidade", [["O que guardamos", "Nome, celular, e-mail (se você quiser), endereços e pedidos."], ["Para que serve", "Entregar o pedido, juntar seus selos e, só se você deixar, avisar de promoções e do lembrete do gás."], ["Localização", "Só é usada quando você toca em Usar minha localização. O ponto vai para o OpenStreetMap descobrir o nome da rua e fica no endereço salvo."], ["Quem vê", "A distribuidora. O entregador vê endereço e telefone só durante a entrega."], ["Seus direitos", "Você pode ver, corrigir e apagar seus dados na aba Conta, a qualquer hora."]]],
    termos: ["Termos de uso", [["Pedidos", "O prazo é uma estimativa e pode mudar com chuva, trânsito e movimento. Dá para cancelar até o entregador sair."], ["Preço e pagamento", "Vale o preço que aparece na hora do pedido. O pagamento é feito na entrega."], ["Vasilhame", "Na troca, o vazio precisa ser do mesmo tipo e estar em bom estado."], ["Cupons e selos", "Cada cupom vale uma vez por cliente e não junta com outro no mesmo pedido. Selos e prêmios não viram dinheiro."], ["Indicação", "O prêmio sai quando o primeiro pedido do amigo é entregue. Vale um prêmio por pedido."]]]
  };
  function sobre() {
    abrir('<div class="centro"><img class="marca-s" src="icones/cliente.svg" alt=""><h2>' + esc(P.loja.nome) + '</h2><p class="sub">Versão 5.2, demonstração. Feito pela Rendelab.</p></div><button class="linha toca" data-t="priv"><span class="bol">' + ico("escudo", 20) + '</span><span class="n"><b>Política de privacidade</b></span>' + ico("chevronRight", 18) + '</button><button class="linha toca" data-t="termos"><span class="bol">' + ico("recibo", 20) + '</span><span class="n"><b>Termos de uso</b></span>' + ico("chevronRight", 18) + "</button>", "Sobre");
    $$("#folha [data-t]").forEach(x => x.onclick = () => { const [t, l] = TEXTOS[x.dataset.t]; abrir("<h2>" + t + "</h2>" + l.map(([a, c]) => '<h3 class="tx">' + a + '</h3><p class="sub">' + c + "</p>").join("") + '<p class="aviso">Texto de exemplo. O definitivo entra com os dados da distribuidora.</p><button class="btn sec" id="voltaS">Voltar</button>', t); $("#voltaS").onclick = sobre });
  }
  function zap() {
    const p = abertos()[0], m = p ? "Olá! Quero falar sobre o pedido " + p.num + "." : "Olá! Quero tirar uma dúvida sobre gás e água.", n = api.soNum(P.loja.whats);
    if (n.length >= 10) return void window.open("https://wa.me/55" + n + "?text=" + encodeURIComponent(m), "_blank", "noopener");
    abrir('<h2>WhatsApp da distribuidora</h2><p class="sub">Aqui abre a conversa com o número da loja e a mensagem já escrita:</p><div class="balao">' + esc(m) + '</div><p class="aviso">Demonstração: ainda não há número cadastrado, então nada é enviado.</p><button class="btn" data-a="fechar">Entendi</button>', "WhatsApp");
  }
  function lojaInfo() { abrir("<h2>" + esc(P.loja.nome) + '</h2><p class="sub">' + esc(P.loja.endereco) + '</p><h3>Horário</h3><div class="hor">' + P.loja.horario.map(h => "<p><span>" + esc(h.nome) + "</span><b>" + (h.on ? h.abre + " às " + h.fecha : "Fechado") + "</b></p>").join("") + '</div><button class="btn zap" data-a="zap">' + ico("whatsapp", 20) + "Chamar no WhatsApp</button>", "Sobre a loja") }

  Object.assign(ACOES, { ficha, enviar, denovo, avalia, novoEnd, zap, lojaInfo, enderecos, duvidas, sobre, sair, tiraCupom: () => { eu.cupom = ""; salva(); pintaTudo(true) },
    qtd: b => { const l = eu.sacola[+b.dataset.i]; if (!l) return; l.qtd = Math.min(api.MAX_QTD, l.qtd + +b.dataset.d); if (l.qtd < 1) eu.sacola.splice(+b.dataset.i, 1); salva(); pintaTudo(true) },
    campo: b => { const g = b.dataset.g; f[g] = g === "querTroco" ? !!b.dataset.v : b.dataset.v; pintaTudo(true) }, usaEnd: b => { eu.end = +b.dataset.i; salva(); pintaTudo(true) },
    cancela: b => { const id = b.dataset.id; abrir('<h2>Cancelar o pedido?</h2><p class="sub">A distribuidora é avisada na hora.</p><button class="btn perigo" id="simc">Sim, cancelar</button><button class="btn sec" data-a="fechar">Voltar</button>', "Cancelar"); $("#simc").onclick = () => { fechar(); tenta(() => api.cancelarCliente(eu.id, id)) } },
    apaga: () => { abrir('<h2>Apagar sua conta?</h2><p class="sub">Você perde os selos e o lembrete, e o endereço sai deste celular. Os pedidos já feitos continuam no registro da distribuidora.</p><button class="btn perigo" id="sima">Apagar</button><button class="btn sec" data-a="fechar">Voltar</button>', "Apagar conta"); $("#sima").onclick = () => { if (tenta(() => api.apagarConta(eu.id)) === false) return fechar(); zera(); toast("Conta apagada.") } } });
  document.addEventListener("input", e => {
    const c = e.target.dataset.c; if (!c) return;
    if (c === "troco") { f.troco = e.target.value; const v = valor(f.troco), t = total(); $("#avTroco").textContent = v >= t ? "O entregador leva " + fmt(v - t) + " de troco." : "" }
  });
  addEventListener("storage", e => { if (e.key === null || (e.key === "gasagua:v2:cliente" && !e.newValue)) location.reload() });   // recomeçou a demonstração

  /* link de indicação: ?ind=CODIGO */
  const ind = new URLSearchParams(location.search).get("ind"); if (ind && /^[A-Za-z0-9]{4,12}$/.test(ind)) { if (!C.dados) guarda.gravar("ind", ind.toUpperCase()); history.replaceState(null, "", location.pathname) }

  /* abertura: a logo se monta e pousa no lugar dela no cabeçalho; tocar pula */
  const ab = $("#abertura"); $("#abNome").textContent = P.loja.nome; ab.onclick = () => ab.remove(); ab.addEventListener("animationend", e => { if (e.target === ab) ab.remove() });

  comeca("pedir", () => { atualiza(); $("#rodape").hidden = tela !== "sacola"; ({ pedir: pintaPedir, sacola: pintaSacola, pedidos: pintaPedidos, beneficios: Clube.pinta, conta: pintaConta })[tela](); pintaVerSacola() },
    [{ id: "pedir", nome: "Pedir", ico: "recibo" }, { id: "pedidos", nome: "Pedidos", ico: "history", conta: () => abertos().length }, { id: "beneficios", nome: "Benefícios", ico: "presente", conta: () => C.fidel.on && C.selos >= C.fidel.meta ? 1 : 0 }, { id: "conta", nome: "Conta", ico: "user" }]);
  setInterval(() => meus.forEach(p => { if (p.st === "rota" && !p.perto && Mapa.parte(p) >= .8) tenta(() => api.chegando(eu.id, p.id)) }), 2000);   // demonstração: posição simulada
  convidaInstalar(() => tela === "pedir" && !nSac() && !abertos().length && !$("#abertura"));
  setInterval(() => { const a = api.publico().aberta; if (a !== P.aberta) pintaTudo() }, 30000);
  const alvo = $(".cabeca .logo").getBoundingClientRect(); if (alvo.width) { ab.style.setProperty("--x", alvo.left + alvo.width / 2 + "px"); ab.style.setProperty("--y", alvo.top + alvo.height / 2 + "px"); const l = $(".ab-logo"); if (l) { ab.style.setProperty("--dx", alvo.left + alvo.width / 2 - innerWidth / 2 + "px"); ab.style.setProperty("--dy", alvo.top + alvo.height / 2 - l.offsetTop - l.offsetHeight / 2 + "px") } }
})();
