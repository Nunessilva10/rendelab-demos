/* Cadastro por código, promoções, cartão de selos e lembrete do gás (v4, 25/12/2026) */
const Clube = (function () {
  let X = null;   // { eu, conta, salva, entrou } vindos do cliente.js
  const PAL = { gas: "no gás", agua: "na água", outros: "em outros produtos" }, dataBR = d => d.split("-").reverse().slice(0, 2).join("/");
  const regras = p => [p.so1 ? "Só no primeiro pedido" : "Uma vez por cliente", p.min ? "Pedido a partir de " + fmt(p.min) + (p.cat ? " " + PAL[p.cat] : "") : p.cat ? "Vale " + PAL[p.cat] : "", "Até " + dataBR(p.ate)].filter(Boolean);

  /* ---------- cadastro: dados, código, novidades ---------- */
  function cadastro(depois) {
    const eu = X.eu(), d = X.conta().dados, f = { nome: d ? d.nome : eu.nome, zap: d ? d.zap : eu.zap, email: d ? d.email : "", canal: "whatsapp" };
    const passo = n => '<div class="pontos" role="img" aria-label="Passo ' + n + ' de 2">' + [1, 2].map(i => '<i class="' + (i <= n ? "on" : "") + '"></i>').join("") + "</div>";
    function um() {
      abrir(passo(1) + "<h2>" + (d ? "Trocar o número" : "Vamos começar!") + '</h2><p class="sub">Sem senha e sem CPF. Você confirma com um código.</p><form id="fc" novalidate><label for="cNome">Nome</label><input id="cNome" autocomplete="name" maxlength="60" placeholder="Ex.: Maria José" value="' + esc(f.nome) + '"><label for="cZap">Celular com DDD</label><input id="cZap" type="tel" inputmode="tel" autocomplete="tel-national" maxlength="16" placeholder="(81) 90000-0000" value="' + esc(telBonito(f.zap)) + '"><p class="rotulo">Receber o código por</p><div class="ops tres-op">' + Object.entries(api.CANAIS).map(([k, t]) => '<button type="button" class="op" data-k="' + k + '">' + t + "</button>").join("") + '</div><div id="cxMail"><label for="cMail">E-mail</label><input id="cMail" type="email" inputmode="email" autocomplete="email" maxlength="80" placeholder="voce@exemplo.com" value="' + esc(f.email) + '"></div><button class="btn">Receber código</button></form>', "Cadastro");
      const pinta = () => { $$("#fc [data-k]").forEach(b => { b.classList.toggle("on", b.dataset.k === f.canal); b.setAttribute("aria-pressed", b.dataset.k === f.canal) }); $("#cxMail").hidden = f.canal !== "email" }; pinta();
      $$("#fc [data-k]").forEach(b => b.onclick = () => { f.canal = b.dataset.k; pinta() });
      $("#cZap").oninput = e => { f.zap = api.soNum(e.target.value); if (e.inputType !== "deleteContentBackward") e.target.value = telBonito(f.zap) };
      $("#fc").onsubmit = e => { e.preventDefault(); f.nome = $("#cNome").value; f.zap = api.soNum($("#cZap").value); f.email = $("#cMail").value.trim(); envia() };
    }
    function envia() { const c = tenta(() => api.pedirCodigo(eu.id, f.canal === "email" ? f : Object.assign({}, f, { email: "" }))); if (c) dois(c) }
    function dois(cod) {
      const para = f.canal === "email" ? f.email : telBonito(f.zap);
      abrir(passo(2) + '<h2>Digite o código</h2><p class="sub">Enviado por ' + api.CANAIS[f.canal] + " para <b>" + esc(para) + '</b></p><form id="fk" novalidate><label class="so" for="cCod">Código de 6 números</label><input id="cCod" class="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••"><button class="btn">Confirmar</button></form><div class="balao"><small>Demonstração: a mensagem chegaria assim</small><br>Seu código é <b>' + cod + '</b>. Não passe para ninguém.</div><div class="lado"><button class="lnk" id="cMuda">Corrigir dados</button><button class="lnk" id="cDeNovo">Enviar outro</button></div>', "Código");
      const ok = () => { const r = tenta(() => api.confirmarCodigo(eu.id, $("#cCod").value)); if (!r) { if ($("#cCod")) { $("#cCod").value = ""; $("#cCod").focus() } return } X.entrou(r.id); r.novo ? tres() : fim(d ? "Número atualizado." : "Que bom te ver de novo!") };
      $("#cCod").oninput = e => { e.target.value = api.soNum(e.target.value).slice(0, 6); if (e.target.value.length === 6) ok() };
      $("#fk").onsubmit = e => { e.preventDefault(); ok() }; $("#cMuda").onclick = um; $("#cDeNovo").onclick = () => { envia(); toast("Código novo enviado.") }; $("#cCod").focus();
    }
    function tres() {
      let quer = false; const c = X.conta().dados;
      abrir('<div class="centro"><div class="okk">' + ico("check", 38) + "</div><h2>Tudo certo, " + esc(c.nome.split(" ")[0]) + '!</h2><p class="sub">Quer saber primeiro das promoções?</p></div><form id="fn" novalidate><div class="toggle caixa"><span class="n"><b>Receber promoções</b><small>Dá para desligar quando quiser, na Conta</small></span><button type="button" class="sw" role="switch" aria-checked="false" aria-label="Receber promoções" id="cQuer"></button></div><label for="cM2">E-mail (opcional)</label><input id="cM2" type="email" inputmode="email" autocomplete="email" maxlength="80" placeholder="voce@exemplo.com" value="' + esc(c.email) + '">' + (X.conta().ind.on ? '<label for="cInd">Alguém indicou? Código (opcional)</label><input id="cInd" class="maius" maxlength="12" autocapitalize="characters" autocomplete="off" placeholder="Ex.: MARIA1234" value="' + esc(guarda.ler("ind", "")) + '">' : "") + '<button class="btn">Continuar</button></form>', "Cadastro pronto");
      $("#cQuer").onclick = e => { quer = !quer; e.currentTarget.classList.toggle("on", quer); e.currentTarget.setAttribute("aria-checked", quer) };
      $("#fn").onsubmit = e => { e.preventDefault(); if (tenta(() => api.perfil(X.eu().id, { promo: quer, email: $("#cM2").value, ind: $("#cInd") ? $("#cInd").value.trim() : "" }))) { guarda.gravar("ind", ""); fim("Cadastro pronto.") } };
    }
    function fim(t) { fechar(); pintaTudo(true); toast(t); if (depois) depois() }
    um();
  }

  /* ---------- faixa de promoções da tela inicial ---------- */
  const FOTO = { gas: "img/p13.jpg", agua: "img/agua-20l.jpg", outros: "img/sem-foto.svg", "": "img/p13.jpg" };
  function faixa() {
    const l = X.conta().cupons.filter(p => !p.usado); if (!l.length) return "";
    return '<div class="promos" id="promos" role="group" aria-label="Promoções">' + l.map(p => '<button class="promo ' + (p.cat || "geral") + '" data-a="cupom" data-id="' + esc(p.id) + '"><span><b>' + esc(p.titulo) + "</b><small>" + (p.min ? "A partir de " + fmt(p.min) : "Até " + dataBR(p.ate)) + '</small><em>Usar cupom</em></span><i><img src="' + FOTO[p.cat] + '" alt=""></i></button>').join("") + "</div>" + (l.length > 1 ? '<div class="bolinhas" id="bolinhas" aria-hidden="true">' + l.map((p, i) => '<i class="' + (i ? "" : "on") + '"></i>').join("") + "</div>" : "");
  }
  let rolou = 0;   // a tela repinta quando chega novidade; a faixa fica onde a pessoa deixou
  function ligaFaixa() {
    const f = $("#promos"); if (!f) return; const marca = () => { rolou = f.scrollLeft; const n = Math.round(rolou / (f.firstElementChild.offsetWidth + 10)), fim = f.scrollLeft + f.clientWidth >= f.scrollWidth - 4; $$("#bolinhas i").forEach((b, i, t) => b.classList.toggle("on", i === (fim && t.length ? t.length - 1 : n))) };
    f.scrollLeft = rolou; f.addEventListener("scroll", marca, { passive: true }); if (rolou) marca();
  }
  function usar(cod) { X.eu().cupom = cod; X.salva(); if (aberta()) fechar(); const tem = X.eu().sacola.length; ir(tem ? "sacola" : "pedir"); toast(tem ? "Cupom colocado na sacola." : "Cupom guardado. Agora escolha os produtos.") }
  function cupom(b) {
    const p = X.conta().cupons.find(x => x.id === b.dataset.id); if (!p) return toast(ERROS.CUPOM);
    abrir('<div class="centro"><div class="valor ' + (p.cat || "geral") + '">' + quanto(p) + "</div><h2>" + esc(p.titulo) + '</h2><p class="cupom-cod">' + esc(p.cod) + '</p></div><ul class="regras">' + regras(p).map(r => "<li>" + ico("check", 18) + esc(r) + "</li>").join("") + '</ul><button class="btn" id="usaCupom"' + (p.usado ? " disabled" : "") + ">" + (p.usado ? "Você já usou" : "Usar este cupom") + "</button>", "Cupom");
    $("#usaCupom").onclick = () => usar(p.cod);
  }

  /* ---------- benefícios ---------- */
  const prazoTxt = n => n > 1 ? "Deve acabar em " + n + " dias" : n === 1 ? "Deve acabar amanhã" : n === 0 ? "Deve acabar hoje" : "Já deve estar no fim";
  function pinta() {
    const C = X.conta(), F = C.fidel, n = Math.min(C.selos, F.meta), tem = C.selos >= F.meta;
    $("#beneficios").innerHTML = (C.dados ? "" : '<div class="card entrar"><span class="n"><b>Entre para juntar selos</b><small>Leva menos de um minuto</small></span><button class="mini" data-a="entrar">Entrar</button></div>') +
      (F.on ? '<div class="card selos"><div class="topo"><h3>Cartão do gás</h3><span>' + n + " de " + F.meta + '</span></div><div class="carimbos">' + Array.from({ length: F.meta }, (_, i) => '<i class="' + (i < n ? "on" : "") + '">' + ico(i === F.meta - 1 ? "presente" : "flame", 21) + "</i>").join("") + "</div><p>" + (tem ? "Você ganhou " + fmt(F.premio) + " de desconto!" : "Cada botijão entregue vale um selo. Complete e ganhe " + fmt(F.premio) + " de desconto no gás.") + "</p>" + (tem ? '<button class="btn" data-a="usarSelos">Usar meu prêmio</button>' : "") + "</div>" : "") +
      (C.ind.on ? '<div class="card indica"><div class="topo"><h3>Indique e ganhe</h3>' + (C.ind.amigos ? "<span>" + C.ind.amigos + (C.ind.amigos === 1 ? " amigo" : " amigos") + "</span>" : "") + "</div><p>" + (C.ind.indicado ? "Você foi indicado! São " + fmt(C.ind.valor) + " no primeiro pedido." : C.ind.premios ? "Você tem " + C.ind.premios + (C.ind.premios === 1 ? " prêmio" : " prêmios") + " de " + fmt(C.ind.valor) + ". Use um por pedido." : "Seu amigo ganha " + fmt(C.ind.valor) + " no primeiro pedido. Quando ele receber, você ganha também.") + "</p>" + (C.ind.indicado || C.ind.premios ? '<button class="btn" data-a="usarInd" data-v="' + (C.ind.indicado ? "INDICADO" : "INDICOU") + '">Usar ' + fmt(C.ind.valor) + "</button>" : "") + '<button class="btn sec" data-a="indique">' + ico("amigos", 19) + "Convidar amigo</button></div>" : "") + '<h2>Cupons</h2>' + (C.cupons.length ? C.cupons.map(p => '<button class="card cup' + (p.usado ? " usado" : "") + '" data-a="cupom" data-id="' + esc(p.id) + '"><span class="valor ' + (p.cat || "geral") + '">' + quanto(p) + '</span><span class="n"><b>' + esc(p.titulo) + "</b><small>" + (p.usado ? "Já usado" : regras(p).slice(1).join(" · ")) + "</small></span>" + ico("chevronRight", 18) + "</button>").join("") : '<p class="nada">Nenhum cupom agora. Volte em breve.</p>') +
      '<h2>Lembrete do gás</h2><div class="card toggle"><span class="bol">' + ico("bell", 20) + '</span><span class="n"><b>' + (C.dados && C.dados.lemb ? prazoTxt(C.faltam) : "Não fique sem gás") + "</b><small>" + (C.dados && C.dados.lemb ? "Conta de " + C.dados.lemb.dias + " dias por botijão" : "A gente avisa antes de acabar") + '</small></span><button class="mini sec" data-a="lembrete">' + (C.dados && C.dados.lemb ? "Mudar" : "Ligar") + "</button></div>";
  }
  function lembrete() {
    const C = X.conta(); if (!C.dados) return cadastro(lembrete);
    const L = C.dados.lemb, hoje = api.inicioDia(Date.now()); let dias = L ? L.dias : 45, ha = L ? null : 0;
    const DUR = [[30, "1 mês"], [45, "1 mês e meio"], [60, "2 meses"], [90, "3 meses"]], HA = [[0, "Hoje"], [7, "Semana passada"], [15, "15 dias atrás"], [30, "1 mês atrás"]];
    abrir('<h2>Lembrete do gás</h2><p class="sub">É uma estimativa, para você pedir com calma.</p><p class="rotulo">Um botijão dura quanto aí?</p><div class="ops" id="lD">' + DUR.map(([v, t]) => '<button class="op" data-v="' + v + '">' + t + '</button>').join("") + '</div><p class="rotulo">' + (L ? "Trocou por fora? Quando foi?" : "Quando trocou o último?") + '</p><div class="ops" id="lH">' + HA.map(([v, t]) => '<button class="op" data-v="' + v + '">' + t + '</button>').join("") + '</div><p class="aviso">Quando você pede por aqui, a conta recomeça sozinha. A distribuidora vê quando está perto do fim e pode chamar você.</p><button class="btn" id="lOk">' + (L ? "Salvar" : "Ligar lembrete") + "</button>" + (L ? '<button class="lnk perigo" id="lNao">Desligar lembrete</button>' : ""), "Lembrete do gás");
    const marca = () => { $$("#lD .op").forEach(b => { b.classList.toggle("on", +b.dataset.v === dias); b.setAttribute("aria-pressed", +b.dataset.v === dias) }); $$("#lH .op").forEach(b => { const o = ha !== null && +b.dataset.v === ha; b.classList.toggle("on", o); b.setAttribute("aria-pressed", o) }) }; marca();
    $$("#lD .op").forEach(b => b.onclick = () => { dias = +b.dataset.v; marca() }); $$("#lH .op").forEach(b => b.onclick = () => { ha = +b.dataset.v; marca() });
    const grava = (d, b, t) => { fechar(); tenta(() => api.lembrete(X.eu().id, d, b), t) };
    $("#lOk").onclick = () => { const d = new Date(hoje); grava(dias, ha === null ? L.base : new Date(d.getFullYear(), d.getMonth(), d.getDate() - ha).getTime(), "Lembrete ligado.") };
    if ($("#lNao")) $("#lNao").onclick = () => grava(0, 0, "Lembrete desligado.");
  }
  const avisoGas = () => { const C = X.conta(); return C.faltam !== null && C.faltam <= 7 ? '<div class="sempre"><span class="bol">' + ico("flame", 21) + "</span><span><small>Seu gás</small><b>" + prazoTxt(C.faltam) + '</b></span><button class="mini" data-a="ficha" data-id="' + esc((api.publico().produtos.find(p => p.cat === "gas" && p.on) || {}).id) + '">Pedir gás</button></div>' : "" };

  function indique() {
    const C = X.conta(); if (!C.dados) return cadastro(indique); const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname + "?ind=" + C.ind.cod : "", msg = "Peço meu gás e minha água por este app. Use meu código " + C.ind.cod + " no cadastro e ganhe " + fmt(C.ind.valor) + " no primeiro pedido." + (url ? " " + url : "");
    abrir('<div class="centro"><h2>Ganhe ' + fmt(C.ind.valor) + ' por amigo</h2><p class="sub">Ele ganha ' + fmt(C.ind.valor) + ' no primeiro pedido. Quando a entrega chega, você ganha também.</p><button class="cupom-cod grande" id="iC" aria-label="Copiar código">' + esc(C.ind.cod) + ico("copiar", 20) + '</button></div><button class="btn zap" id="iZ">' + ico("whatsapp", 20) + "Convidar pelo WhatsApp</button>" + (navigator.share ? '<button class="btn sec" id="iS">Outras formas</button>' : "") + '<p class="aviso centro">Vale para quem ainda não pediu. Um prêmio por pedido.</p>', "Indique e ganhe");
    $("#iC").onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(C.ind.cod) : Promise.reject()).then(() => toast("Código copiado."), () => toast("Seu código é " + C.ind.cod));
    $("#iZ").onclick = () => window.open("https://wa.me/?text=" + encodeURIComponent(msg), "_blank", "noopener"); if ($("#iS")) $("#iS").onclick = () => navigator.share({ text: msg }).catch(() => {});
  }

  /* ---------- meus dados ---------- */
  function dados() {
    const c = X.conta().dados; if (!c) return cadastro();
    abrir('<h2>Meus dados</h2><form id="fd" novalidate><label for="dN">Nome</label><input id="dN" autocomplete="name" maxlength="60" value="' + esc(c.nome) + '"><p class="rotulo">Celular confirmado</p><div class="fixo-campo"><span>' + esc(telBonito(c.zap)) + '</span><button type="button" class="lnk" id="dZ">Trocar</button></div><label for="dE">E-mail</label><input id="dE" type="email" inputmode="email" autocomplete="email" maxlength="80" placeholder="Opcional" value="' + esc(c.email) + '"><button class="btn">Salvar</button></form><button class="lnk perigo" data-a="apaga">Apagar minha conta</button>', "Meus dados");
    $("#dZ").onclick = () => cadastro(); $("#fd").onsubmit = e => { e.preventDefault(); if (tenta(() => api.perfil(X.eu().id, { nome: $("#dN").value, email: $("#dE").value }), "Dados salvos.")) fechar() };
  }

  Object.assign(ACOES, { indique, usarInd: b => usar(b.dataset.v), entrar: () => cadastro(), cupom, lembrete, dados, usarSelos: () => usar(api.SELOS), querPromo: () => { const c = X.conta().dados; if (!c) return cadastro(); tenta(() => api.perfil(X.eu().id, { promo: !c.promo }), c.promo ? "Você não recebe mais promoções." : "Combinado, avisamos das promoções.") } });
  return { liga: x => X = x, cadastro, faixa, ligaFaixa, pinta, avisoGas };
})();
