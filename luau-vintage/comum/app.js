/* Luau Vintage · logica das duas versoes. <body data-v="A"> = lista rapida, <body data-v="B"> = com fotos.
   Teste: tudo fica salvo so neste navegador (sem banco). */
(function () {
  const D = window.LUAU, V = document.body.dataset.v, IMG = "../comum/img/";
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
  const fmt = n => "R$ " + Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(",00", "");
  /* o indice 2 ("a caminho") nao e mais usado: a mesa e perto, o pedido vai de producao direto para entregue */
  const ETAPAS = [0, 1, 3], proxima = st => st === 0 ? 1 : 3;
  const ST = ["Recebido", "Em produção", "A caminho", "Entregue", "Cancelado"];
  const INSTA = "https://www.instagram.com/" + D.instagram + "/";
  const ICO_INSTA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6" fill="currentColor"/></svg>';
  const btnInsta = '<a class="btn insta" href="' + INSTA + '" target="_blank" rel="noopener">' + ICO_INSTA + "Seguir o Luau no Instagram</a>";

  /* ---------- guarda ---------- */
  const KEY = "luau9:" + V;
  const ler = (k, d) => { try { const v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : d } catch (e) { return d } };
  const gravar = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)) } catch (e) {} };
  const copia = x => JSON.parse(JSON.stringify(x));
  const novoEstado = () => ({ menu: copia(D.menu), extras: copia(D.complementos), pedidos: [], mesas: [], chamados: [], clientes: [], prox: 101 });
  let S = ler("", null) || novoEstado();
  let meus = ler(":meus", []);
  let sacola = [];                       // [{id, qtd, ops:[], obs}]
  if (/[?&]vista=olhar/.test(location.search)) document.body.classList.add("olhar");   // link da bio: ve o cardapio, mas so pede quem esta na mesa
  let form = { nome: ler(":nome", ""), obs: "", mesa: "" };
  let tela = "cardapio", dono = false, vistos = new Set(S.pedidos.map(p => p.id));
  try { dono = sessionStorage.getItem(KEY + ":dono") === "1" } catch (e) {}
  if (/[?&]vista=cliente/.test(location.search)) dono = false;   // usado na apresentacao, com cliente e painel lado a lado

  /* ---------- mesa: vem do QR. Sem QR, pergunta so na hora de pedir ---------- */
  const limpaMesa = t => String(t || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
  const mesaURL = limpaMesa(new URLSearchParams(location.search).get("mesa"));
  /* A mesa do QR vale so para a noite. Depois de MESA_VALE ela se solta e o cliente escaneia de novo ou escolhe na lista.
     O endereco perde o ?mesa= para que reabrir a aba ou o historico em outro dia nao prenda na mesa antiga. */
  const MESA_VALE = 12 * 36e5;
  let mesaQR = null;
  if (mesaURL) {
    gravar(":mesa", { m: /^[ao][1-5]$/i.test(mesaURL) ? mesaURL.toUpperCase() : mesaURL, em: Date.now(), qr: true });
    const u = new URL(location.href); u.searchParams.delete("mesa"); history.replaceState(history.state, "", u.pathname + u.search + u.hash);
  }
  function confereMesa() {
    const g = ler(":mesa", null), vale = g && Date.now() - g.em < MESA_VALE && Date.now() >= g.em, antes = mesaQR + "|" + form.mesa;
    mesaQR = vale && g.qr ? g.m : null; form.mesa = vale && !g.qr ? g.m : "";
    if (g && !vale) gravar(":mesa", null);
    return antes !== mesaQR + "|" + form.mesa;
  }
  confereMesa();
  const escolheMesa = m => { form.mesa = m; gravar(":mesa", m ? { m, em: Date.now(), qr: false } : null) };
  const MESAS = ["A", "O"].flatMap(l => [1, 2, 3, 4, 5].map(n => l + n));
  const textoMesa = m => /^[AO][1-5]$/.test(m) ? "Mesa 0" + m[1] + (m[0] === "A" ? " · pé na areia" : " · orla") : /^\d+$/.test(m) ? "Mesa " + m.padStart(2, "0") : m;
  const nomeMesa = m => esc(textoMesa(m));
  const todasMesas = () => MESAS.concat(S.mesas || []);

  const item = id => S.menu.find(i => i.id == id);
  const qtdSacola = () => sacola.reduce((a, l) => a + l.qtd, 0);
  const extra = id => S.extras.find(e => e.id === id);
  const unit = l => item(l.id).preco + l.ex.reduce((a, e) => a + (extra(e) ? extra(e).preco : 0), 0);
  const totSacola = () => sacola.reduce((a, l) => a + l.qtd * unit(l), 0);
  const detalhe = l => l.ops.concat(l.ex.map(e => "+ " + extra(e).nome), l.obs || []).join(", ");
  const simples = (l, id) => l.id === id && !l.ops.length && !l.ex.length && !l.obs;
  const qtdItem = id => sacola.filter(l => l.id === id).reduce((a, l) => a + l.qtd, 0);
  function limpaSacola() { sacola = sacola.filter(l => l.qtd > 0 && item(l.id) && !item(l.id).esgotado); sacola.forEach(l => l.ex = l.ex.filter(e => extra(e) && extra(e).on)) }
  function salvar() { gravar("", S); pinta() }

  /* ---------- folha, aviso, sino ---------- */
  function abrir(html) { $("#toast").classList.remove("on"); $("#folha").innerHTML = html; $("#modal").classList.add("on"); $("#folha").scrollTop = 0; historico(); $$("#folha [data-fecha]").forEach(b => b.onclick = fechar) }
  function fechar() { $("#modal").classList.remove("on"); historico() }

  /* Botao/gesto de voltar do celular: fecha a folha ou volta ao cardapio, em vez de sair do app */
  const aberta = () => $("#modal").classList.contains("on");
  const nivel = () => (tela !== "cardapio" ? 1 : 0) + (buscando ? 1 : 0) + (aberta() ? 1 : 0);
  const passo = () => (history.state && history.state.luau) || 0;
  let esperando = false, th;
  function historico() { clearTimeout(th); th = setTimeout(acerta, 0) }
  function acerta() {
    if (esperando) return;
    let p = passo(); const n = nivel();
    if (n > p) while (p < n) history.pushState({ luau: ++p }, "");
    else if (n < p) { esperando = true; history.go(n - p) }
  }
  addEventListener("popstate", () => {
    if (esperando) { esperando = false; return acerta() }
    while (nivel() > passo()) { if (aberta()) $("#modal").classList.remove("on"); else if (buscando) { buscando = false; $("#busca").classList.remove("on") } else mostra("cardapio") }
    if (nivel() < passo()) historico();
  });
  $("#modal").onclick = e => { if (e.target.id === "modal") fechar() };
  addEventListener("keydown", e => { if (e.key === "Escape") aberta() ? fechar() : fechaBusca() });
  let tt;
  function toast(txt, desfazer) {
    const t = $("#toast"); t.innerHTML = "<span>" + esc(txt) + "</span>" + (desfazer ? "<button>Desfazer</button>" : "");
    if (desfazer) t.querySelector("button").onclick = () => { t.classList.remove("on"); desfazer() };
    t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), desfazer ? 6000 : 2600);
  }
  let ts;
  function sino(p) {
    $("#sino").innerHTML = "<span>" + (p.motivo ? nomeMesa(p.mesa).split(" · ")[0] + " chama · " + esc(p.motivo) : "Pedido novo · " + nomeMesa(p.mesa).split(" · ")[0] + " · " + fmt(p.total).replace(" ", "\u00a0")) + "</span><u>ver</u>";
    $("#sino").classList.add("on"); clearTimeout(ts); ts = setTimeout(() => $("#sino").classList.remove("on"), 8000);
    try { navigator.vibrate && navigator.vibrate([200, 100, 200]) } catch (e) {}
    try {
      const a = new (window.AudioContext || window.webkitAudioContext)();
      [880, 1175].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * .18; o.frequency.value = f; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.start(t); o.stop(t + .36) });
    } catch (e) {}
  }
  $("#sino").onclick = () => { $("#sino").classList.remove("on"); aba = "fila"; mostraAba(); ir("painel") };

  /* ---------- cardapio ---------- */
  const foto = i => IMG + (i.foto || D.icones[i.cat] || "cat-espeto.svg");
  const mais = i => i.esgotado ? "" : (qtdItem(i.id) ? '<b class="tem">' + qtdItem(i.id) + "</b>" : "") + '<button class="soma" data-um="' + i.id + '" aria-label="Adicionar um ' + esc(i.nome) + '">+</button>';
  function poe(id, q) { const l = sacola.find(x => simples(x, id)); l ? l.qtd += q : sacola.push({ id, qtd: q, ops: [], ex: [], obs: "" }) }
  function pintaCardapio() {
    const cats = D.categorias.filter(c => S.menu.some(i => i.cat === c));
    const barra = '<div class="barcat"><div class="cats">' + cats.map((c, n) => '<button class="cat' + (n ? "" : " on") + '" data-cat="' + n + '">' + c + "</button>").join("") + '</div><button class="lupa" id="lupa" aria-label="Buscar no cardápio">' + LUPA + "</button></div>";
    if (V === "A") {
      $("#menu").innerHTML = '<div class="papel"><div class="cab">Cardápio</div>' + barra + cats.map((c, n) => '<h3 id="c' + n + '">' + c + "</h3>" +
        S.menu.filter(i => i.cat === c).map(i => {
          const q = qtdItem(i.id);
          return '<div class="item' + (i.esgotado ? " esgot" : "") + '"><div class="n">' + esc(i.nome) + (i.obs ? "<small>" + esc(i.obs) + "</small>" : "") + '</div><div class="p">' + fmt(i.preco) + "</div>" +
            (i.esgotado ? '<span class="selo">Esgotado</span>' : (q ? '<button class="mm menos" data-menos="' + i.id + '" aria-label="Tirar um ' + esc(i.nome) + '">−</button><span class="qt">' + q + "</span>" : "") + '<button class="mm" data-soma="' + i.id + '" aria-label="Adicionar ' + esc(i.nome) + '">+</button>') + "</div>";
        }).join("")).join("") + "</div>";
    } else {
      const dest = S.menu.filter(i => i.destaque);
      $("#menu").innerHTML = barra + (dest.length ? '<h3>Destaques da brasa</h3><div class="dest">' + dest.map(i =>
        '<div class="dcard' + (i.esgotado ? " esgot" : "") + '"><button class="ver" data-ver="' + i.id + '"><img src="' + foto(i) + '" alt=""><span class="n">' + esc(i.nome) + '</span><span class="p">' + (i.esgotado ? "Esgotado" : fmt(i.preco)) + "</span></button>" + mais(i) + "</div>").join("") + "</div>" : "") +
        cats.map((c, n) => '<h3 id="c' + n + '">' + c + '</h3><div class="grade">' + S.menu.filter(i => i.cat === c).map(i =>
          '<div class="fitem' + (i.esgotado ? " esgot" : "") + '"><button class="ver" data-ver="' + i.id + '"><span class="n">' + esc(i.nome) + (i.obs ? "<small>" + esc(i.obs) + "</small>" : "") + '<span class="p">' + (i.esgotado ? '<span class="selo" style="display:inline-block;color:#fff">Esgotado</span>' : fmt(i.preco)) + '</span></span><span class="f"><img src="' + foto(i) + '" alt="" loading="lazy"></span></button>' + mais(i) + "</div>").join("") + "</div>").join("") +
        '<p class="ilus">Fotos ilustrativas.</p>';
    }
    $("#lupa").onclick = abreBusca;
    $$("[data-cat]").forEach(b => b.onclick = () => {
      $$("[data-cat]").forEach(x => x.classList.toggle("on", x === b));
      document.getElementById("c" + b.dataset.cat).scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $$("[data-soma]").forEach(b => b.onclick = () => { const id = +b.dataset.soma, l = sacola.find(x => x.id === id); l ? l.qtd++ : sacola.push({ id, qtd: 1, ops: [], ex: [], obs: "" }); mudouSacola() });
    $$("[data-menos]").forEach(b => b.onclick = () => { sacola.find(x => x.id === +b.dataset.menos).qtd--; mudouSacola() });
    $$("[data-um]").forEach(b => b.onclick = () => { const id = +b.dataset.um; poe(id, 1); mudouSacola(); toast("1x " + item(id).nome + " na sacola", () => { const l = sacola.find(x => simples(x, id)); if (l) l.qtd--; mudouSacola() }) });
    $$("[data-ver]").forEach(b => b.onclick = () => { const i = item(b.dataset.ver); i.esgotado ? toast(i.nome + " esgotou por hoje.") : ficha(i) });
  }

  /* ---------- busca com sugestoes (mesma ideia da tapiocaria) ---------- */
  const LUPA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
  const norm = t => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/-/g, " ").replace(/\bh20\b/g, "h2o");
  let buscando = false;
  const SOLTAS = /\b(com|de|da|do|e)\b/g, semSoltas = t => t.replace(SOLTAS, m => "#".repeat(m.length)), solta = p => /^(com|de|da|do|e)$/.test(p);   // "co" nao pode achar "com"
  const tem = (t, p) => (solta(p) ? t : semSoltas(t)).includes(" " + p);
  const texto = i => " " + norm(i.nome + " " + i.cat + " " + (i.obs || "") + " " + (D.apelidos[i.id] || ""));
  function acha(q) {
    const ps = norm(q).split(/\s+/).filter(Boolean); if (!ps.length) return [];
    const nota = i => { const n = norm(i.nome); return n.startsWith(ps.join(" ")) ? 0 : (" " + n).includes(" " + ps.join(" ")) ? 1 : ps.every(p => (" " + n).includes(" " + p)) ? 2 : 3 };
    return S.menu.filter(i => { const t = texto(i); return ps.every(p => tem(t, p)) }).sort((a, b) => nota(a) - nota(b) || !!a.esgotado - !!b.esgotado);
  }
  function completa(q) {   // o resto da palavra que aparece apagado no campo
    const n = norm(q); if (!n.trim()) return "";
    const t = D.termos.concat(S.menu.map(i => i.nome)).find(x => norm(x).startsWith(n) && x.length > q.length && acha(x).length);
    return t ? t.slice(q.length) : "";
  }
  const marca = (nome, q) => { const ps = norm(q).split(/\s+/).filter(Boolean), n = " " + semSoltas(norm(nome)); let m = null; ps.forEach(p => { const k = n.indexOf(" " + p); if (k >= 0 && !m) m = [k, k + p.length] }); return m ? esc(nome.slice(0, m[0])) + "<mark>" + esc(nome.slice(m[0], m[1])) + "</mark>" + esc(nome.slice(m[1])) : esc(nome) };
  function abreBusca() { buscando = true; $("#busca").classList.add("on"); $("#q").value = ""; pintaBusca(); $("#q").focus(); historico() }
  function fechaBusca() { if (!buscando) return; buscando = false; $("#busca").classList.remove("on"); $("#q").blur(); historico() }
  function pintaBusca() {
    const q = $("#q").value, l = q.trim() ? acha(q) : S.menu.filter(i => i.destaque), n = norm(q).trim();
    $("#resto").innerHTML = "<i>" + esc(q) + "</i>" + esc(completa(q)); $("#limpaq").hidden = !q;
    const ts = D.termos.filter(t => (!n || (" " + norm(t)).includes(" " + n)) && norm(t) !== n && acha(t).length).slice(0, n ? 4 : 8);
    $("#achados").innerHTML = (ts.length ? '<div class="termos">' + ts.map(t => "<button data-termo='" + esc(t) + "'>" + esc(t) + "</button>").join("") + "</div>" : "") +
      (l.length ? '<p class="qtos">' + (q.trim() ? l.length + (l.length === 1 ? " opção" : " opções") : "Destaques da casa") + "</p>" + l.map(i => '<div class="ach' + (i.esgotado ? " esgot" : "") + '"><button class="ver" data-ach="' + i.id + '"><img src="' + foto(i) + '" alt=""><span><b>' + marca(i.nome, q) + "</b><small>" + (i.esgotado ? "Esgotado por hoje" : fmt(i.preco)) + "</small></span></button>" + (i.esgotado ? "" : (qtdItem(i.id) ? '<em>' + qtdItem(i.id) + "</em>" : "") + '<button class="mm" data-achmais="' + i.id + '" aria-label="Adicionar ' + esc(i.nome) + '">+</button>') + "</div>").join("")
        : '<div class="vazio"><b>Não achamos "' + esc(q.trim()) + '"</b>Tente carne, camarão ou Coca-Cola.</div>');
    $$("[data-termo]").forEach(b => b.onclick = () => { $("#q").value = b.dataset.termo; pintaBusca(); $("#achados").scrollTop = 0 });
    $$("[data-achmais]").forEach(b => b.onclick = () => { const id = +b.dataset.achmais; poe(id, 1); mudouSacola(); pintaBusca(); toast("1x " + item(id).nome + " na sacola") });
    $$("[data-ach]").forEach(b => b.onclick = () => { const i = item(b.dataset.ach); if (i.esgotado) return toast(i.nome + " esgotou por hoje."); $("#q").blur();
      if (V === "B") return ficha(i);
      fechaBusca(); const el = $('[data-soma="' + i.id + '"]').closest(".item"); setTimeout(() => el.scrollIntoView({ block: "center" }), 60); el.classList.add("pisca"); setTimeout(() => el.classList.remove("pisca"), 1800) });
  }
  $("#q").oninput = pintaBusca;
  $("#q").onkeydown = e => {
    const c = completa($("#q").value);
    if (c && (e.key === "Enter" || (e.key === "ArrowRight" && $("#q").selectionStart === $("#q").value.length))) { e.preventDefault(); $("#q").value += c; pintaBusca() } else if (e.key === "Enter") $("#q").blur();
  };
  $("#limpaq").onclick = () => { $("#q").value = ""; pintaBusca(); $("#q").focus() };
  $("#fechaq").onclick = fechaBusca;
  function mudouSacola() {
    limpaSacola();
    const dx = $("#menu .dest") ? $("#menu .dest").scrollLeft : 0, x = $("#menu .cats") ? $("#menu .cats").scrollLeft : 0, on = $("#menu .cat.on") ? $("#menu .cat.on").dataset.cat : "0";
    pintaCardapio(); $("#menu .cats").scrollLeft = x; if ($("#menu .dest")) $("#menu .dest").scrollLeft = dx; $$("#menu .cat").forEach(c => c.classList.toggle("on", c.dataset.cat === on));
    pintaSacola(); pintaNav();
  }

  /* ficha do item (versao B) */
  function ficha(i) {
    let q = 1; const ops = i.opcoes || D.opcoes[i.cat] || [], sel = new Set(), ex = new Set();
    const comps = S.extras.filter(e => e.on && e.cats.includes(i.cat));
    const ponto = ops.includes("Ao ponto");
    abrir('<img class="heroi" src="' + foto(i) + '" alt=""><h2 style="margin-top:14px">' + esc(i.nome) + '</h2><p class="sub" style="margin:0">' + (i.obs ? esc(i.obs) : "") + '</p>' +
      (ops.length ? "<label>Como você prefere?</label><div class='ops'>" + ops.map(o => '<button class="op" data-op="' + o + '">' + o + "</button>").join("") + "</div>" : "") +
      (comps.length ? "<label>Quer complementar? <small>(preços de exemplo)</small></label><div class='comps'>" + comps.map(e => '<button class="comp" aria-pressed="false" data-ex="' + e.id + '"><i></i><span>' + esc(e.nome) + "</span><b>" + (e.preco ? "+ " + fmt(e.preco) : "grátis") + "</b></button>").join("") + "</div>" : "") +
      '<label for="fobs">Observação (opcional)</label><input id="fobs" maxlength="100" placeholder="Escreva aqui se precisar">' +
      '<div class="rod"><div class="step"><button class="mm" data-q="-1" aria-label="Menos um">−</button><span class="qt">1</span><button class="mm" data-q="1" aria-label="Mais um">+</button></div><button class="btn" data-add></button></div><button class="btn sec" data-fecha>Voltar ao cardápio</button>');
    const f = $("#folha"), upd = () => { f.querySelector(".qt").textContent = q; f.querySelector("[data-add]").textContent = "Adicionar · " + fmt(unit({ id: i.id, ex: [...ex] }) * q) };
    f.querySelectorAll("[data-ex]").forEach(b => b.onclick = () => { const e = b.dataset.ex, t = ex.has(e); t ? ex.delete(e) : ex.add(e); b.classList.toggle("on", !t); b.setAttribute("aria-pressed", !t); upd() });
    f.querySelectorAll("[data-q]").forEach(b => b.onclick = () => { q = Math.max(1, q + +b.dataset.q); upd() });
    f.querySelectorAll("[data-op]").forEach(b => b.onclick = () => {
      const o = b.dataset.op, tinha = sel.has(o); if (ponto) { sel.clear(); f.querySelectorAll(".op").forEach(x => x.classList.remove("on")) }
      tinha ? sel.delete(o) : sel.add(o); b.classList.toggle("on", !tinha);
    });
    f.querySelector("[data-add]").onclick = () => {
      const obs = $("#fobs").value.trim(), o = [...sel], e = S.extras.map(x => x.id).filter(x => ex.has(x));
      const igual = sacola.find(l => l.id === i.id && l.obs === obs && l.ops.join() === o.join() && l.ex.join() === e.join());
      igual ? igual.qtd += q : sacola.push({ id: i.id, qtd: q, ops: o, ex: e, obs });
      fechar(); mudouSacola(); toast(q + "x " + i.nome + " na sacola");
    };
    upd();
  }

  /* ---------- sacola ---------- */
  function pintaSacola() {
    limpaSacola();
    const c = $("#sacola");
    if (!sacola.length) {
      c.innerHTML = '<div class="card vazio"><b>Sua sacola está vazia</b>Escolha o que quer no cardápio e volte aqui.<button class="btn" data-ir="cardapio">Ver o cardápio</button></div>';
      return ligaIr(c);
    }
    c.innerHTML = '<div class="card">' + sacola.map((l, n) => { const i = item(l.id), ex = detalhe(l);
      return '<div class="linha"><div class="n">' + esc(i.nome) + "<small>" + fmt(unit(l) * l.qtd) + (ex ? " · " + esc(ex) : "") + '</small></div><button class="mm" data-l="' + n + '" data-d="-1" aria-label="Tirar um">−</button><span class="qt">' + l.qtd + '</span><button class="mm" data-l="' + n + '" data-d="1" aria-label="Mais um">+</button></div>' }).join("") +
      '<div class="total"><span>Total</span><span>' + fmt(totSacola()) + "</span></div></div>" +
      '<div class="card">' + (mesaQR ? '<div class="chipmesa" style="margin:0">' + nomeMesa(mesaQR) + '</div><p class="aviso">Mudou de lugar? Escaneie o QR da nova mesa.</p>' :
        '<label for="fmesa" style="margin-top:0">Em qual mesa você está?</label><select id="fmesa"><option value="">Escolha sua mesa</option>' + todasMesas().map(m => '<option value="' + esc(m) + '"' + (form.mesa === m ? " selected" : "") + ">" + nomeMesa(m) + "</option>").join("") + "</select>") +
      (cad ? '<div class="meucad"><span><b>' + esc(cad.nome) + "</b>" + telBonito(cad.tel) + '</span><button id="editacad">Editar</button></div><input id="fnome" type="hidden" value="' + esc(form.nome) + '">' : '<label for="fnome">Seu nome</label><input id="fnome" maxlength="30" required autocomplete="given-name" value="' + esc(form.nome) + '">') +
      '<label for="fobsp">Observação do pedido (opcional)</label><textarea id="fobsp" rows="2" maxlength="200" placeholder="Ex.: carne bem passada">' + esc(form.obs) + "</textarea>" +
      '<button class="btn" id="enviar">Enviar pedido · ' + fmt(totSacola()) + '</button><button class="btn sec" data-ir="cardapio">Voltar ao cardápio</button></div>';
    c.querySelectorAll("[data-l]").forEach(b => b.onclick = () => { sacola[+b.dataset.l].qtd += +b.dataset.d; mudouSacola() });
    $("#fnome").oninput = e => form.nome = e.target.value; $("#fobsp").oninput = e => form.obs = e.target.value;
    if ($("#fmesa")) $("#fmesa").onchange = e => { escolheMesa(e.target.value); pintaChip(); pintaGarcom() };
    $("#enviar").onclick = enviar; if ($("#editacad")) $("#editacad").onclick = () => cadastro(); ligaIr(c);
  }
  /* ---------- cadastro rapido (opcional): nome e WhatsApp ---------- */
  let cad = ler(":cad", null), depois = ler(":depois", false);
  const soNum = t => String(t).replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "").slice(0, 11);
  const telBonito = t => { t = soNum(t); return t.length < 3 ? t : "(" + t.slice(0, 2) + ") " + (t.length > 10 ? t.slice(2, 7) + "-" + t.slice(7) : t.length > 6 ? t.slice(2, 6) + "-" + t.slice(6) : t.slice(2)) };
  function cadastro(segue) {
    abrir('<div class="centro"><h2>' + (cad ? "Seus dados" : "Quer deixar seu contato?") + '</h2><p class="sub">' + (segue ? "Assim o Luau fala com você se precisar, e na próxima já está tudo preenchido." : "O Luau usa para falar com você sobre o pedido.") + '</p></div><label for="cnome">Seu nome</label><input id="cnome" maxlength="40" autocomplete="name" value="' + esc(cad ? cad.nome : form.nome) + '"><label for="ctel">WhatsApp com DDD</label><input id="ctel" type="tel" inputmode="numeric" maxlength="19" autocomplete="tel-national" placeholder="(81) 90000-0000" value="' + (cad ? telBonito(cad.tel) : "") + '">' +
      '<label class="aceite"><input type="checkbox" id="cok"' + (cad && cad.novidades ? " checked" : "") + '><span>Quero receber novidades e promoções do Luau no WhatsApp</span></label><p class="erro" id="cerro" role="alert"></p>' +
      '<button class="btn" data-salva>' + (segue ? "Salvar e enviar pedido" : "Salvar") + '</button><button class="btn sec" data-depois>' + (segue ? "Deixar para depois e enviar" : "Voltar") + "</button>" + (cad ? '<p class="centro"><button class="tira" id="capaga">Apagar meus dados</button></p>' : ""));
    const f = $("#folha"), t = $("#ctel"); t.oninput = () => { t.value = telBonito(t.value) };
    f.querySelector("[data-salva]").onclick = () => {
      const nome = $("#cnome").value.trim(), tel = soNum(t.value), er = !nome ? ["Escreva seu nome.", "#cnome"] : !/^[1-9]\d9?\d{8}$/.test(tel) ? ["Confira o número: DDD e telefone.", "#ctel"] : null;
      if (er) { $("#cerro").textContent = er[0]; return $(er[1]).focus() }
      S.clientes = (S.clientes || []).filter(c => c.tel !== tel && (!cad || c.tel !== cad.tel));
      cad = { nome, tel, novidades: $("#cok").checked, em: cad ? cad.em : Date.now() }; S.clientes.unshift(cad); gravar(":cad", cad); form.nome = nome;
      if (segue) segue(); else { salvar(); fechar(); toast("Dados salvos") }
    };
    f.querySelector("[data-depois]").onclick = () => { if (!segue) return fechar(); depois = true; gravar(":depois", true); if (!form.nome.trim()) form.nome = $("#cnome").value; segue() };
    if ($("#capaga")) $("#capaga").onclick = () => { S.clientes = (S.clientes || []).filter(c => c.tel !== cad.tel); S.pedidos.forEach(p => { if (p.tel === cad.tel) { delete p.tel } }); cad = null; gravar(":cad", null); salvar(); fechar(); toast("Seus dados foram apagados") };
  }
  function enviar() {
    if (confereMesa()) { pintaChip(); pintaSacola(); pintaGarcom() }
    const mesa = mesaQR || form.mesa;
    if (!mesa) { $("#fmesa").focus(); return toast("Escolha sua mesa para o pedido chegar até você.") }
    if (!form.nome.trim()) { $("#fnome").focus(); return toast("Escreva seu nome para a gente te chamar.") }
    if (cad || depois) envia(mesa); else cadastro(() => envia(mesa));
  }
  function envia(mesa) {
    const p = { id: Date.now() + "-" + Math.random().toString(36).slice(2, 7), cod: String(S.prox++), mesa, nome: form.nome.trim(), tel: cad ? cad.tel : "", obs: form.obs.trim(), total: totSacola(), st: 0, pago: "nao", em: Date.now(),
      itens: sacola.map(l => ({ nome: item(l.id).nome, qtd: l.qtd, un: unit(l), ex: detalhe(l), comp: l.ex.map(e => extra(e).nome) })) };
    S.pedidos.unshift(p); vistos.add(p.id); meus.unshift(p.id); gravar(":meus", meus = meus.slice(0, 20)); gravar(":nome", p.nome);
    sacola = []; form.obs = ""; salvar(); ir("pedidos");
    abrir('<div class="centro"><div class="okk">✓</div><h2>Pedido enviado!</h2><p class="sub">Pedido #' + p.cod + " · " + nomeMesa(mesa) + '</p></div><p class="aviso centro">Já chegou no painel do Luau. Como você quer pagar?</p><button class="btn" data-pix>Pagar agora com Pix · ' + fmt(p.total) + '</button><button class="btn sec" data-final>Pagar no final</button>');
    $("#folha [data-pix]").onclick = () => pix(p.id); $("#folha [data-final]").onclick = () => obrigado("Tudo certo!", "Você paga no final, direto com o Luau. Agora é só acompanhar.");
  }
  function obrigado(t, txt) {
    abrir('<div class="centro"><div class="logo"><img src="../comum/agua-viva.png" alt=""></div><h2>' + t + '</h2><p class="sub">' + txt + '</p></div><button class="btn" data-fecha>Acompanhar meu pedido</button>');
  }

  /* ---------- Pix (chave falsa de teste) ---------- */
  function crc16(t) { let c = 0xFFFF; for (let i = 0; i < t.length; i++) { c ^= t.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1; c &= 0xFFFF } return c.toString(16).toUpperCase().padStart(4, "0") }
  const emv = (id, v) => id + String(v.length).padStart(2, "0") + v;
  function codigoPix(p) {
    const b = emv("00", "01") + emv("26", emv("00", "br.gov.bcb.pix") + emv("01", D.pix.chave)) + emv("52", "0000") + emv("53", "986") + emv("54", p.total.toFixed(2)) + emv("58", "BR") + emv("59", D.pix.nome) + emv("60", D.pix.cidade) + emv("62", emv("05", "LUAU" + p.cod)) + "6304";
    return b + crc16(b);
  }
  function svgQR(t) { const q = qrcode(0, "M"); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) }
  function pix(id) {
    const p = S.pedidos.find(x => x.id === id), cod = codigoPix(p);
    abrir('<div class="centro"><h2>Pagar com Pix</h2><p class="sub">Pedido #' + p.cod + ' · <b style="color:var(--ambar)">' + fmt(p.total) + '</b></p></div><div class="pixqr">' + svgQR(cod) + '</div><label>Pix copia e cola</label><div class="copia">' + cod + '</div><button class="btn sec" data-copiar>Copiar código</button><button class="btn" data-paguei>Já paguei</button><p class="aviso centro">Teste: a chave é falsa, não pague.</p><button class="btn sec" data-fecha>Voltar</button>');
    $("#folha [data-copiar]").onclick = e => { const ok = () => e.target.textContent = "Copiado ✓"; navigator.clipboard ? navigator.clipboard.writeText(cod).then(ok, () => toast("Segure o código para copiar")) : toast("Segure o código para copiar") };
    $("#folha [data-paguei]").onclick = () => { const a = S.pedidos.find(x => x.id === id); if (a && a.pago === "nao") a.pago = "informado"; salvar(); obrigado("Obrigado!", "O Luau confirma seu Pix e já começa a preparar.") };
  }

  /* ---------- pedidos do cliente ---------- */
  const lista = (p, dono) => { const parcial = p.st < 3 && p.itens.some(i => i.foi);
    return "<ul>" + p.itens.map((i, n) => "<li" + (i.foi && p.st < 4 ? ' class="foi"' : "") + ">" + (dono && p.st === 1 && p.itens.length > 1 ? '<button class="tique" data-foi="' + p.id + "|" + n + '" aria-pressed="' + !!i.foi + '" aria-label="' + esc(i.nome) + ' já entregue"></button>' : "") + "<span>" + i.qtd + "× " + esc(i.nome) + (parcial && i.foi && !dono ? " <em>já na mesa</em>" : "") + (i.ex ? "<small>" + esc(i.ex) + "</small>" : "") + "</span></li>").join("") + "</ul>" + (p.obs ? '<p class="nota">Obs.: ' + esc(p.obs) + "</p>" : "") };
  const hora = t => new Date(t).toTimeString().slice(0, 5);
  const rasc = {};   // avaliacao que o cliente esta escrevendo
  const estrelas = n => "★★★★★☆☆☆☆☆".slice(5 - n, 10 - n);
  const naFila = () => S.pedidos.filter(x => x.st < 3).sort((x, y) => x.em - y.em || x.cod - y.cod), lugar = p => naFila().findIndex(x => x.id === p.id) + 1;
  function lugarFila(p) {
    if (p.st > 2) return "";
    const n = lugar(p), antes = n - 1;
    return '<div class="lugar"><b>' + n + "º</b><span><strong>" + (antes ? "Na fila, com " + antes + (antes === 1 ? " pedido" : " pedidos") + " antes do seu" : p.st ? "Seu pedido é o da vez" : "Você é o próximo da fila") + "</strong>Bebida e pão de alho saem mais rápido e podem chegar antes.</span></div>";
  }
  function avalia(p) {
    if (p.nota) return '<p class="aviso">Sua avaliação: <span class="est">' + estrelas(p.nota) + "</span> Obrigado!</p>";
    const x = rasc[p.id] || { n: 0, c: "" };
    return '<div class="avalia"><b>Como foi?</b><div class="stars" role="group" aria-label="Nota de 1 a 5">' + [1, 2, 3, 4, 5].map(n => '<button data-est="' + p.id + "|" + n + '" aria-label="' + n + (n > 1 ? " estrelas" : " estrela") + '" class="' + (n <= x.n ? "on" : "") + '">★</button>').join("") + "</div>" +
      (x.n ? '<textarea rows="2" maxlength="200" data-com="' + p.id + '" aria-label="Comentário" placeholder="Quer contar mais? (opcional)">' + esc(x.c) + '</textarea><button class="mini" data-avaliar="' + p.id + '">Enviar avaliação</button>' : "") + "</div>";
  }
  /* o cliente cancela sozinho so enquanto o pedido esta em Recebido */
  function cancelaCliente(id) {
    const acha = () => S.pedidos.find(x => x.id === id), p = acha(); if (!p) return;
    const tarde = () => { fechar(); pintaPedidos(); toast("O pedido já entrou em produção.") };
    if (p.st !== 0) return tarde();
    abrir("<h2>Cancelar o pedido?</h2><p class='sub'>Pedido #" + p.cod + " · " + fmt(p.total) + "." + (p.pago !== "nao" ? " Como você já avisou o Pix, o Luau combina a devolução com você." : "") + '</p><button class="btn" data-fecha>Não, quero manter</button><button class="btn sec" style="color:#ffb4ae" data-sim>Sim, cancelar</button>');
    $("#folha [data-sim]").onclick = () => { S = ler("", null) || S; const q = acha(); if (!q || q.st !== 0) return tarde(); q.st = 4; q.quemCancelou = "cliente"; salvar(); fechar(); toast("Pedido cancelado") };
  }
  function pintaPedidos() {
    const c = $("#pedidos"), l = S.pedidos.filter(p => meus.includes(p.id));
    c.innerHTML = (l.length ? l.map(p => '<div class="ped"><div class="top"><b>Pedido #' + p.cod + '</b><span class="st s' + p.st + '">' + ST[p.st] + '</span></div><p class="meta">' + nomeMesa(p.mesa) + " · " + hora(p.em) + " · " + fmt(p.total) + "</p>" +
      (p.st < 4 ? '<div class="passos">' + ETAPAS.map(n => '<span class="' + (n <= p.st ? "on" : "") + (n === p.st && n < 3 ? " agora" : "") + '"><i></i>' + ST[n] + "</span>").join("") + "</div>" + lugarFila(p) : "") + lista(p) +
      (p.st === 4 ? '<span class="pg">' + (p.quemCancelou === "cliente" ? "Você cancelou este pedido" + (p.pago !== "nao" ? ". O Luau devolve o Pix" : "") : "Cancelado pelo Luau. Fale com a equipe") + "</span>" : p.pago === "confirmado" ? '<span class="pg c">Pago ✓</span>' : p.pago === "informado" ? '<span class="pg i">Pix enviado, aguardando o Luau</span>' : '<button class="mini" data-pagar="' + p.id + '">Pagar com Pix · ' + fmt(p.total) + "</button>") + (p.st === 3 ? avalia(p) : "") + (p.st === 0 ? '<div class="desistir"><button data-cancela="' + p.id + '">Cancelar pedido</button><span>Só até entrar em produção</span></div>' : p.st === 1 ? '<p class="aviso">Já está sendo preparado, não dá mais para cancelar. Precisa de algo? <button class="lnk" data-ir="garcom">Chame o garçom</button></p>' : "") + "</div>").join("")
      : '<div class="card vazio"><b>Nenhum pedido ainda</b>Quando você pedir, o andamento aparece aqui.</div>') +
      (l.some(p => p.st < 3) ? cartaoAviso() : "") + (l.length && !cad ? '<button class="btn sec" id="fazcad">Deixar meu nome e WhatsApp</button>' : "") + '<button class="btn sec" data-ir="cardapio">Voltar ao cardápio</button>' + (l.length ? btnInsta : "");
    c.querySelectorAll("[data-pagar]").forEach(b => b.onclick = () => pix(b.dataset.pagar)); ligaIr(c);
    c.querySelectorAll("[data-cancela]").forEach(b => b.onclick = () => cancelaCliente(b.dataset.cancela));
    c.querySelectorAll("[data-est]").forEach(b => b.onclick = () => { const [id, n] = b.dataset.est.split("|"); rasc[id] = { n: +n, c: (rasc[id] || {}).c || "" }; pintaPedidos() });
    c.querySelectorAll("[data-com]").forEach(t => t.oninput = () => rasc[t.dataset.com].c = t.value);
    c.querySelectorAll("[data-avaliar]").forEach(b => b.onclick = () => { const p = S.pedidos.find(x => x.id === b.dataset.avaliar), x = rasc[p.id]; p.nota = x.n; p.coment = x.c.trim(); p.avEm = Date.now(); delete rasc[p.id]; salvar(); toast("Obrigado pela avaliação!") });
    if ($("#fazcad")) $("#fazcad").onclick = () => cadastro(); if ($("#instalar")) $("#instalar").onclick = instalar; if ($("#avisar")) $("#avisar").onclick = avisar;
  }

  /* ---------- instalar na tela inicial + avisos ----------
     O aviso funciona com o app aberto ou em segundo plano. Com ele fechado precisa de Web Push (so com o banco ligado). */
  let convite = null, sw = null;
  const instalado = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const podeAvisar = () => "Notification" in window && Notification.permission === "default";
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); convite = e });
  addEventListener("appinstalled", () => { convite = null; pintaPedidos(); toast("Luau instalado no seu celular") });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").then(x => sw = x).catch(() => {});
  function cartaoAviso() {
    if (instalado() && !podeAvisar()) return "";
    return '<div class="card convite"><img src="../comum/icone-app-192.png" alt=""><div><b>Saiba quando seu pedido ficar pronto</b><p>' + (instalado() ? "Ative o aviso e a gente te chama." : "Coloque o Luau na tela inicial e ative o aviso.") + "</p></div>" +
      (instalado() ? "" : '<button class="mini" id="instalar">Instalar no celular</button>') + (podeAvisar() ? '<button class="mini sec" id="avisar">Ativar aviso</button>' : "") + "</div>";
  }
  async function instalar() {
    if (convite) { convite.prompt(); await convite.userChoice.catch(() => {}); convite = null; return pintaPedidos() }
    const ua = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(ua), cel = ios || /android/i.test(ua), fox = /firefox|fxios/i.test(ua);
    const passos = ios ? ["Toque em <b>Compartilhar</b> (o quadrado com a seta para cima)", "Escolha <b>Adicionar à Tela de Início</b>", "Abra o Luau pelo ícone novo e ative o aviso"]
      : cel && fox ? ["Toque nos <b>três pontinhos</b> do Firefox", "Escolha <b>Adicionar à tela inicial</b>", "Confirme em <b>Adicionar</b>"]
      : cel ? ["Toque nos <b>três pontinhos</b> no canto do navegador", "Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>", "Confirme em <b>Instalar</b>"]
      : fox ? ["O Firefox do computador não instala sites", "Abra este endereço no <b>Chrome</b> ou no <b>Edge</b>, ou no seu celular", "Lá o botão Instalar funciona com um toque"]
      : ["Clique no ícone de <b>instalar</b> na barra de endereço, do lado direito", "Confirme em <b>Instalar</b>"];
    abrir('<div class="centro"><img class="icoapp" src="../comum/icone-app-192.png" alt=""><h2>' + (!cel && fox ? "Instale pelo celular" : "Luau na sua tela inicial") + "</h2></div><ol class='guia'>" + passos.map(p => "<li><span>" + p + "</span></li>").join("") + '</ol><button class="btn" data-fecha>Entendi</button>');
  }
  async function avisar() {
    const ok = await Notification.requestPermission().catch(() => "denied"); pintaPedidos();
    if (ok === "granted") { notifica("Aviso ativado", "Você vai saber quando seu pedido andar."); toast("Aviso ativado") } else toast("O navegador não liberou os avisos.");
  }
  function notifica(t, corpo) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const o = { body: corpo, icon: "../comum/icone-app-192.png", tag: "luau", renotify: true, vibrate: [200, 100, 200] };
    if (sw && sw.active) sw.showNotification(t, o).catch(() => {}); else try { new Notification(t, o) } catch (e) {}
  }
  const AVISO = { 1: "Seu pedido está sendo preparado", 3: "Seu pedido chegou. Bom apetite!", 4: "Seu pedido foi cancelado" };
  function avisaCliente(antes) {
    S.pedidos.filter(p => meus.includes(p.id)).forEach(p => { const a = antes.find(x => x.id === p.id); if (a && a.st !== p.st && AVISO[p.st] && p.st > a.st) { toast(AVISO[p.st]); notifica(AVISO[p.st], "Pedido #" + p.cod + " · " + textoMesa(p.mesa)); try { navigator.vibrate && navigator.vibrate(150) } catch (e) {} } });
    S.pedidos.filter(p => meus.includes(p.id) && p.st === 1).forEach(p => { const a = antes.find(x => x.id === p.id); if (a) p.itens.forEach((i, n) => { if (i.foi && !a.foi[n]) toast(i.nome + " chegou. O resto vem já já.") }) });
    (S.chamados || []).filter(c => c.quem === eu && c.ok).forEach(c => { const a = antes.chamados.find(x => x.id === c.id); if (a && !a.ok) { toast("O garçom já está indo até você."); notifica("O garçom está a caminho", textoMesa(c.mesa)) } });
  }

  /* ---------- chamar o garcom ---------- */
  let eu = ler(":eu", ""); if (!eu) { eu = Math.random().toString(36).slice(2); gravar(":eu", eu) }
  const MOTIVOS = [["Fechar a conta", "M7 3h10v18l-2.5-1.7L12 21l-2.5-1.7L7 21zM10 8h4M10 12h4"], ["Fazer uma pergunta", "M9 9a3 3 0 1 1 4 2.8c-.8.4-1 1-1 1.7M12 17.5v.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"], ["Talher ou guardanapo", "M7 3v7a2 2 0 0 0 4 0V3M9 12v9M16 3c-2 2-2 6 0 8v10"], ["Limpar a mesa", "M4 20h16M7 16l9-9 3 3-6 6zM14 5l5 5"]];
  function pintaGarcom() {
    const c = $("#garcom"), ab = (S.chamados || []).find(x => x.quem === eu && !x.fim && (!x.ok || Date.now() - x.ok < 9e5));
    if (ab) {
      c.innerHTML = '<div class="card centro chamando' + (ab.ok ? " vem" : "") + '"><div class="onda"><img src="../comum/agua-viva.png" alt=""></div><h2>' + (ab.ok ? "O garçom está a caminho" : "Chamado enviado") + '</h2><p class="sub">' + (ab.ok ? "O Luau viu seu chamado e já está indo até você." : "O Luau recebeu e responde aqui.") + "<br>" + nomeMesa(ab.mesa) + " · " + esc(ab.motivo) + " · " + hora(ab.em) + '</p><button class="btn sec" id="desiste">' + (ab.ok ? "Já fui atendido" : "Não preciso mais") + "</button></div>";
      $("#desiste").onclick = () => { if (ab.ok) S.chamados.find(x => x.id === ab.id).fim = true; else S.chamados = S.chamados.filter(x => x.id !== ab.id); salvar(); toast(ab.ok ? "Que bom! Se precisar, é só chamar." : "Chamado cancelado") }; return;
    }
    c.innerHTML = (mesaQR ? "" : '<label for="gmesa">Em qual mesa você está?</label><select id="gmesa"><option value="">Escolha sua mesa</option>' + todasMesas().map(m => '<option value="' + esc(m) + '"' + (form.mesa === m ? " selected" : "") + ">" + nomeMesa(m) + "</option>").join("") + "</select>") +
      '<div class="motivos">' + MOTIVOS.map(([t, d]) => '<button data-mot="' + t + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>' + t + "</button>").join("") + "</div>";
    if ($("#gmesa")) $("#gmesa").onchange = e => { escolheMesa(e.target.value); pintaChip(); pintaSacola() };
    c.querySelectorAll("[data-mot]").forEach(b => b.onclick = () => {
      const mesa = mesaQR || form.mesa; if (!mesa) { $("#gmesa").focus(); return toast("Escolha sua mesa para o garçom te achar.") }
      S.chamados = (S.chamados || []).concat({ id: Date.now() + "g", mesa, motivo: b.dataset.mot, em: Date.now(), quem: eu, ok: false }); vistos.add(S.chamados[S.chamados.length - 1].id); salvar();
    });
  }

  /* ---------- painel do dono ---------- */
  let brasaAberta = true;
  function pintaEspera() { $$("[data-em]").forEach(e => { const m = Math.max(0, Math.floor((Date.now() - e.dataset.em) / 6e4)); e.textContent = m < 1 ? "agora" : "há " + (m < 60 ? m + " min" : Math.floor(m / 60) + "h" + String(m % 60).padStart(2, "0")); e.className = "espera" + (m >= D.demora[1] ? " tarde" : m >= D.demora[0] ? " atencao" : "") }) }
  setInterval(pintaEspera, 30000);
  function pintaFila() {
    const ab = S.pedidos.filter(p => p.st < 3).sort((a, b) => a.em - b.em), novos = ab.filter(p => !p.st).length;
    $("#bNovos").textContent = novos; $("#bNovos").hidden = !novos;
    const ch = (S.chamados || []).filter(x => !x.ok).sort((a, b) => a.em - b.em);
    $("#chamados").innerHTML = ch.map(x => '<div class="chamado"><div><b>' + nomeMesa(x.mesa) + "</b><span>" + esc(x.motivo) + " · " + hora(x.em) + '</span></div><button class="mini" data-atende="' + x.id + '">Atender</button></div>').join("");
    $$("[data-atende]").forEach(b => b.onclick = () => { const x = S.chamados.find(y => y.id === b.dataset.atende); x.ok = Date.now(); salvar(); toast(nomeMesa(x.mesa).split(" · ")[0] + ": cliente avisado que você está indo", () => { x.ok = false; const y = S.chamados.find(z => z.id === x.id); if (y) y.ok = false; salvar() }) });
    const soma = {}; ab.forEach(p => p.itens.forEach(i => { if (!i.foi) soma[i.nome] = (soma[i.nome] || 0) + i.qtd }));
    const falta = Object.entries(soma).sort((a, b) => b[1] - a[1]);
    $("#brasa").innerHTML = ab.length > 1 ? '<details class="card brasa"' + (brasaAberta ? " open" : "") + '><summary>Falta sair, tudo somado</summary><p>' + falta.map(([n, q]) => "<span><b>" + q + "×</b> " + esc(n) + "</span>").join("") + "</p></details>" : "";
    if ($("#brasa details")) $("#brasa details").ontoggle = e => brasaAberta = e.target.open;
    $("#fila").innerHTML = ab.length ? ab.map((p, n) => '<div class="ped' + (p.st ? "" : " novo") + '"><div class="top"><b><i class="ordem">' + (n + 1) + "º</i>" + nomeMesa(p.mesa).split(" · ")[0] + '</b><span class="st s' + p.st + '">' + ST[p.st] + '</span></div><div class="top"><p class="meta">' + (nomeMesa(p.mesa).split(" · ")[1] ? nomeMesa(p.mesa).split(" · ")[1] + " · " : "") + '#' + p.cod + (p.nome ? " · " + esc(p.nome) : "") + (p.tel ? " · " + telBonito(p.tel) : "") + " · " + hora(p.em) + " · " + fmt(p.total) + '<span class="espera" data-em="' + p.em + '"></span></p><button class="mais" data-mais="' + p.id + '" aria-label="Mais opções do pedido ' + p.cod + '">⋯</button></div>' + lista(p, true) +
      '<div class="top"><button class="mini" data-av="' + p.id + '">' + ["✔ Aceitar e produzir", "✔ Entregue na mesa", "✔ Entregue na mesa"][p.st] + "</button>" +
      (p.pago === "confirmado" ? '<span class="pg c">Pago ✓</span>' : p.pago === "informado" ? '<button class="mini pix" data-conf="' + p.id + '">Pix informado · confirmar</button>' : '<span class="pg">Paga no final</span>') + "</div></div>").join("")
      : '<p class="aviso">Nenhum pedido aberto. Quando um cliente finalizar, ele aparece aqui na hora.</p>';
    const muda = (id, campo, v, msg) => { const p = S.pedidos.find(x => x.id === id), antes = p[campo]; p[campo] = v; salvar(); toast(msg, () => { const q = S.pedidos.find(x => x.id === id); if (q) q[campo] = antes; salvar() }) };
    $$("[data-av]").forEach(b => b.onclick = () => { const p = S.pedidos.find(x => x.id === b.dataset.av); muda(p.id, "st", proxima(p.st), "#" + p.cod + ": " + ST[proxima(p.st)]) });
    $$("[data-foi]").forEach(b => b.onclick = () => { const [id, n] = b.dataset.foi.split("|"), p = S.pedidos.find(x => x.id === id), i = p.itens[+n]; i.foi = !i.foi;
      if (p.itens.every(x => x.foi)) { p.st = 3; salvar(); toast("#" + p.cod + ": tudo entregue", () => { const q = S.pedidos.find(x => x.id === id); if (q) { q.st = 1; q.itens[+n].foi = false } salvar() }) } else salvar() });
    pintaEspera();
    $$("[data-mais]").forEach(b => b.onclick = () => { const p = S.pedidos.find(x => x.id === b.dataset.mais);
      abrir("<h2>Pedido #" + p.cod + "</h2><p class='sub'>" + nomeMesa(p.mesa) + " · " + fmt(p.total) + '</p><button class="btn sec" data-fecha>Voltar ao painel</button><button class="btn sec" style="color:#ffb4ae" data-c>Cancelar este pedido</button>');
      $("#folha [data-c]").onclick = () => { abrir("<h2>Cancelar mesmo?</h2><p class='sub'>O pedido #" + p.cod + " da " + nomeMesa(p.mesa) + " sai da fila e o cliente vê como cancelado." + (p.pago !== "nao" ? " O cliente já informou o Pix: combine a devolução." : "") + '</p><button class="btn" data-fecha>Não, manter o pedido</button><button class="btn perigo" data-sim>Sim, cancelar</button>');
        $("#folha [data-sim]").onclick = () => { fechar(); muda(p.id, "st", 4, "#" + p.cod + " cancelado") } } });
    const hoje = S.pedidos.filter(p => new Date(p.em).toDateString() === new Date().toDateString());
    $("#kAb").textContent = ab.length; $("#kEn").textContent = hoje.filter(p => p.st === 3).length; $("#kTo").textContent = fmt(hoje.filter(p => p.st < 4).reduce((a, p) => a + p.total, 0));
    const fim = S.pedidos.filter(p => p.st >= 3);
    $("#fim").innerHTML = fim.length ? fim.map(p => '<div class="toggle"><span>#' + p.cod + " · " + nomeMesa(p.mesa) + " · " + fmt(p.total) + "</span>" + (p.st === 3 && p.pago !== "confirmado" ? '<button class="mini pix" data-conf="' + p.id + '">' + (p.pago === "informado" ? "Confirmar Pix" : "Recebi") + "</button>" : '<span class="st s' + p.st + '">' + (p.st === 4 && p.pago !== "nao" ? "Devolver Pix" : p.quemCancelou === "cliente" ? "Cliente cancelou" : ST[p.st]) + "</span>") + "</div>").join("") : '<p class="aviso">Nada finalizado ainda.</p>';
    $$("[data-conf]").forEach(b => b.onclick = () => muda(b.dataset.conf, "pago", "confirmado", "Pagamento confirmado"));
    if (!novos && !ch.length) $("#sino").classList.remove("on");
  }
  function pintaProdutos() {
    if ($("#prod").contains(document.activeElement) && document.activeElement.tagName === "INPUT") return;
    $("#esg").innerHTML = S.menu.map(i => '<div class="toggle"><span>' + esc(i.nome) + (i.esgotado ? ' <span class="selo">Esgotado</span>' : "") + '</span><button class="sw' + (i.esgotado ? "" : " on") + '" role="switch" aria-checked="' + !i.esgotado + '" data-esg="' + i.id + '" aria-label="' + esc(i.nome) + ' disponível"></button></div>').join("");
    $("#prod").innerHTML = S.menu.map(i => '<div class="toggle"><span>' + esc(i.nome) + '</span><input inputmode="decimal" data-pr="' + i.id + '" aria-label="Preço de ' + esc(i.nome) + '" value="' + i.preco.toFixed(2).replace(".", ",") + '"></div>').join("");
    $("#comps").innerHTML = S.extras.map(e => '<div class="toggle"><span>' + esc(e.nome) + " <small>" + (e.preco ? "+ " + fmt(e.preco) : "grátis") + '</small></span><button class="sw' + (e.on ? " on" : "") + '" role="switch" aria-checked="' + e.on + '" data-comp="' + e.id + '" aria-label="' + esc(e.nome) + '"></button></div>').join("");
    $$("[data-comp]").forEach(b => b.onclick = () => { const e = extra(b.dataset.comp); e.on = !e.on; salvar() });
    $$("[data-esg]").forEach(b => b.onclick = () => { const i = item(b.dataset.esg); i.esgotado = !i.esgotado; salvar() });
    $$("[data-pr]").forEach(b => b.onchange = () => { const v = parseFloat(b.value.replace(",", ".")), i = item(b.dataset.pr); if (v > 0) { i.preco = v; b.blur(); salvar(); toast("Preço atualizado") } else b.value = i.preco.toFixed(2).replace(".", ",") });
  }
  /* ---------- vendas e avaliacoes (vieram da tapiocaria) ---------- */
  let periodo = "hoje", exemplo = null, mesRef = 0, diaSel = null;
  function fazExemplo() {
    const r = []; let n = 0; const rnd = () => (n = (n * 9301 + 49297) % 233280) / 233280, m = D.menu;
    for (let d = 0; d < 75; d++) { const q = d === 0 ? 14 : [0, 5, 6].includes(new Date(Date.now() - d * 864e5).getDay()) ? 16 + Math.floor(rnd() * 14) : 0;
      for (let k = 0; k < q; k++) { const t = new Date(Date.now() - d * 864e5); t.setHours(18 + Math.floor(Math.sqrt(rnd()) * 5), Math.floor(rnd() * 60)); const it = [1, 2, 3].slice(0, 1 + Math.floor(rnd() * 3)).map(() => { const i = m[Math.floor(rnd() * rnd() * m.length)], c = rnd() > .7 ? [D.complementos[Math.floor(rnd() * 3)]] : []; return { nome: i.nome, qtd: 1 + Math.floor(rnd() * 2), un: i.preco + c.reduce((a, x) => a + x.preco, 0), comp: c.map(x => x.nome) } });
        r.push({ id: "x" + r.length, em: +t, st: rnd() > .04 ? 3 : 4, pago: rnd() > .35 ? "confirmado" : "nao", itens: it, total: it.reduce((a, i) => a + i.un * i.qtd, 0), nota: rnd() > .6 ? 4 + Math.round(rnd()) : 0 }) } }
    return r;
  }
  const mesmoDia = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  function barras(cols) { const mx = Math.max(1, ...cols.map(c => c.v)); return '<div class="graf">' + cols.map(c => '<div class="' + (c.on ? "on" : "") + '"><b>' + (c.v ? Math.round(c.v) : "") + '</b><i style="height:' + Math.max(3, Math.round(c.v / mx * 100)) + 'px"></i><span>' + c.t + "</span></div>").join("") + "</div>" }
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function calendario(m0, noMes, soma) {
    const n = new Date(m0.getFullYear(), m0.getMonth() + 1, 0).getDate(), hoje = new Date(), dias = [];
    for (let d = 1; d <= n; d++) dias.push(soma(noMes.filter(p => p.st < 4 && new Date(p.em).getDate() === d)));
    const mx = Math.max(1, ...dias);
    return '<div class="card cal"><div class="calcab"><button data-mes="-1" aria-label="Mês anterior">‹</button><b>' + MESES[m0.getMonth()] + " " + m0.getFullYear() + '</b><button data-mes="1" aria-label="Próximo mês"' + (mesRef >= 0 ? " disabled" : "") + '>›</button></div><div class="dias">' + ["D", "S", "T", "Q", "Q", "S", "S"].map(x => "<span>" + x + "</span>").join("") + "<span></span>".repeat(m0.getDay()) +
      dias.map((v, i) => '<button data-dia="' + (i + 1) + '" class="' + (v ? "cv" : "") + (v > mx * .6 ? " forte" : "") + (diaSel === i + 1 ? " sel" : "") + (mesmoDia(new Date(m0.getFullYear(), m0.getMonth(), i + 1), hoje) ? " hj" : "") + '" style="--f:' + (v ? (.2 + .8 * v / mx).toFixed(2) : 0) + '"' + (v ? "" : " disabled") + ' aria-label="Dia ' + (i + 1) + (v ? ", " + fmt(v) : ", sem vendas") + '"><b>' + (i + 1) + "</b>" + (v ? "<small>" + Math.round(v) + "</small>" : "") + "</button>").join("") + '</div><p class="aviso">' + (diaSel ? "Toque no dia de novo para ver o mês inteiro." : "Toque em um dia para ver só ele. Quanto mais forte a cor, maior a venda.") + "</p></div>";
  }
  function pintaVendas() {
    const base = exemplo || S.pedidos, ini = new Date(); ini.setHours(0, 0, 0, 0); ini.setDate(ini.getDate() - 6);
    const m0 = new Date(); m0.setHours(0, 0, 0, 0); m0.setDate(1); m0.setMonth(m0.getMonth() + mesRef); const m1 = new Date(m0); m1.setMonth(m1.getMonth() + 1);
    const noMes = base.filter(p => p.em >= +m0 && p.em < +m1), soma = a => a.reduce((t, p) => t + p.total, 0), porHora = periodo === "hoje" || (periodo === "mes" && diaSel);
    const l = periodo === "mes" ? (diaSel ? noMes.filter(p => new Date(p.em).getDate() === diaSel) : noMes) : base.filter(p => periodo === "hoje" ? mesmoDia(p.em, Date.now()) : p.em >= +ini), v = l.filter(p => p.st < 4);
    const pagos = soma(v.filter(p => p.pago === "confirmado")), falta = soma(v) - pagos, canc = l.filter(p => p.st === 4), it = {}, co = {};
    v.forEach(p => p.itens.forEach(i => { const x = it[i.nome] = it[i.nome] || { q: 0, t: 0 }; x.q += i.qtd; x.t += (i.un || 0) * i.qtd; (i.comp || []).forEach(c => co[c] = (co[c] || 0) + i.qtd) }));
    const top = Object.entries(it).sort((a, b) => b[1].q - a[1].q).slice(0, 6), mx = top.length ? top[0][1].q : 1, h = new Date().getHours();
    const cols = porHora ? [18, 19, 20, 21, 22].map(x => ({ t: x + "h", on: periodo === "hoje" && h === x, v: soma(v.filter(p => { const y = new Date(p.em).getHours(); return x === 18 ? y >= 6 && y <= 18 : x === 22 ? y >= 22 || y < 6 : y === x })) }))
      : [6, 5, 4, 3, 2, 1, 0].map(d => { const t = new Date(); t.setDate(t.getDate() - d); return { t: d ? ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][t.getDay()] : "hoje", on: !d, v: soma(v.filter(p => mesmoDia(p.em, t))) } });
    $("#vendas").innerHTML = '<div class="abas mini-abas"><button data-per="hoje" class="' + (periodo === "hoje" ? "on" : "") + '">Hoje</button><button data-per="semana" class="' + (periodo === "semana" ? "on" : "") + '">7 dias</button><button data-per="mes" class="' + (periodo === "mes" ? "on" : "") + '">Mês</button></div>' +
      (periodo === "mes" ? calendario(m0, noMes, soma) : "") + (exemplo ? '<p class="faixa">Mostrando dados de exemplo</p>' : "") +
      '<div class="card destaque-v"><span>Total vendido' + (periodo !== "mes" ? "" : diaSel ? " em " + diaSel + " de " + MESES[m0.getMonth()] : " em " + MESES[m0.getMonth()]) + '</span><strong>' + fmt(soma(v)) + "</strong><p>" + v.length + (v.length === 1 ? " pedido" : " pedidos") + " · ticket médio " + fmt(v.length ? soma(v) / v.length : 0) + "</p></div>" +
      (periodo === "mes" && !diaSel ? "" : '<div class="card"><b class="titulo">' + (porHora ? "Por horário" : "Por dia") + ' <small>em R$</small></b>' + barras(cols) + "</div>") +
      '<div class="card"><b class="titulo">Caixa</b><div class="seg"><i style="flex:' + pagos + ';background:var(--ok)"></i><i style="flex:' + falta + ';background:var(--ambar)"></i></div><div class="toggle"><span>Pix confirmado</span><b>' + fmt(pagos) + '</b></div><div class="toggle"><span>Falta receber ou confirmar</span><b>' + fmt(falta) + '</b></div><div class="toggle" style="border:0"><span>Cancelados (' + canc.length + ")</span><b>" + fmt(soma(canc)) + "</b></div></div>" +
      '<div class="card"><b class="titulo">Mais vendidos</b>' + (top.length ? top.map(([n, x]) => '<div class="rank"><div><span>' + x.q + "× " + esc(n) + "</span><b>" + fmt(x.t) + '</b></div><i style="width:' + Math.round(x.q / mx * 100) + '%"></i></div>').join("") : '<p class="aviso">Ainda sem vendas neste período.</p>') + (Object.keys(co).length ? '<p class="aviso">Complementos: ' + Object.entries(co).sort((a, b) => b[1] - a[1]).map(([n, q]) => q + "× " + esc(n)).join(", ") + "</p>" : "") + "</div>" +
      '<button class="btn sec" id="exemplo">' + (exemplo ? "Voltar aos dados reais" : "Ver com dados de exemplo") + "</button>";
    $$("[data-per]").forEach(b => b.onclick = () => { periodo = b.dataset.per; diaSel = null; mesRef = 0; pintaVendas() });
    $$("[data-mes]").forEach(b => b.onclick = () => { mesRef += +b.dataset.mes; diaSel = null; pintaVendas() }); $$("[data-dia]").forEach(b => b.onclick = () => { diaSel = diaSel === +b.dataset.dia ? null : +b.dataset.dia; pintaVendas() }); $("#exemplo").onclick = () => { exemplo = exemplo ? null : fazExemplo(); pintaVendas(); pintaClientes() };
  }
  function pintaClientes() {
    const l = exemplo ? [["Ana Souza", 5, 1], ["Marcos Lima", 4, 1], ["Juliana Reis", 3, 0], ["Pedro Alves", 2, 1], ["Carla Nunes", 1, 0]].map(([nome, n, nv], i) => ({ nome, tel: "8190000000" + (i + 1), novidades: !!nv, n, t: n * 37 - i * 3, ex: 1 }))
      : (S.clientes || []).map(c => { const p = S.pedidos.filter(x => x.tel === c.tel && x.st < 4); return Object.assign({ n: p.length, t: p.reduce((a, x) => a + x.total, 0) }, c) });
    $("#clientes").innerHTML = (exemplo ? '<p class="faixa">Mostrando dados de exemplo</p>' : "") + (l.length ? '<div class="card" style="margin-top:0"><b class="titulo">Cadastrados <small>' + l.length + "</small></b>" + l.map(c => '<div class="cli"><div><b>' + esc(c.nome) + "</b><span>" + telBonito(c.tel) + "</span><small>" + c.n + (c.n === 1 ? " pedido" : " pedidos") + " · " + fmt(c.t) + (c.novidades ? " · aceita novidades" : "") + "</small></div>" + (c.ex ? '<span class="mini sec">WhatsApp</span>' : '<a class="mini sec" target="_blank" rel="noopener" href="https://wa.me/55' + c.tel + '">WhatsApp</a>') + "</div>").join("") + '<button class="btn sec" id="baixacli">Baixar lista</button><p class="aviso">Promoção só para quem marcou que aceita novidades.</p></div>'
      : '<div class="card vazio" style="margin-top:0"><b>Nenhum cadastro ainda</b>Quem deixa nome e WhatsApp ao pedir aparece aqui.</div>');
    if ($("#baixacli")) $("#baixacli").onclick = () => { const q = s => '"' + String(s).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"', a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeffNome;WhatsApp;Pedidos;Total;Aceita novidades\r\n" + l.map(c => [q(c.nome), q(telBonito(c.tel)), c.n, String(c.t).replace(".", ","), c.novidades ? "sim" : "não"].join(";")).join("\r\n")], { type: "text/csv" })); a.download = "clientes-luau.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) };
  }
  function pintaAval() {
    const l = S.pedidos.filter(p => p.nota).sort((a, b) => b.avEm - a.avEm), m = l.length ? l.reduce((a, p) => a + p.nota, 0) / l.length : 0;
    $("#avaliacoes").innerHTML = l.length ? '<div class="card destaque-v"><span>Nota média</span><strong>' + m.toFixed(1).replace(".", ",") + '</strong><p><span class="est">' + estrelas(Math.round(m)) + "</span> " + l.length + (l.length === 1 ? " avaliação" : " avaliações") + "</p></div>" + l.map(p => '<div class="ped"><div class="top"><span class="est">' + estrelas(p.nota) + '</span><span class="meta">#' + p.cod + " · " + nomeMesa(p.mesa) + "</span></div>" + (p.coment ? '<p style="margin-top:8px">' + esc(p.coment) + "</p>" : "") + "</div>").join("")
      : '<div class="card vazio"><b>Nenhuma avaliação ainda</b>Quando o pedido é entregue, o cliente dá a nota e ela aparece aqui.</div>';
  }
  let aba = "fila";
  $$("[data-aba]").forEach(b => b.onclick = () => { aba = b.dataset.aba; mostraAba(); scrollTo(0, 0) });
  function mostraAba() { $$("[data-aba]").forEach(b => b.classList.toggle("on", b.dataset.aba === aba)); $$(".painel-aba").forEach(x => x.hidden = x.id !== "p-" + aba) }
  $("#nCat").innerHTML = D.categorias.map(c => "<option>" + c + "</option>").join("");
  $("#nAdd").onclick = () => { const n = $("#nNome").value.trim(), v = parseFloat($("#nPreco").value.replace(",", ".")); if (!n || !(v > 0)) return toast("Preencha nome e preço."); S.menu.push({ id: Date.now(), cat: $("#nCat").value, nome: n, preco: v }); $("#nNome").value = $("#nPreco").value = ""; salvar(); toast(n + " entrou no cardápio") };
  const linkMesa = m => location.href.split(/[?#]/)[0] + "?mesa=" + encodeURIComponent(m);
  function pintaQR() {
    if (!$("#dQR").open) return;
    $("#qrs").innerHTML = (S.mesas || []).slice().reverse().concat(MESAS).map(m => '<div class="qr">' + nomeMesa(m) + '<a href="' + linkMesa(m) + '" target="_blank" rel="noopener" aria-label="Abrir o cardápio da ' + nomeMesa(m) + '">' + svgQR(linkMesa(m)) + '</a><button class="baixa" data-bx="' + esc(m) + '">Baixar para imprimir</button>' + (MESAS.includes(m) ? "" : '<button class="tira" data-tira="' + esc(m) + '">Remover</button>') + "</div>").join("");
    $$("[data-bx]").forEach(b => b.onclick = () => baixaQR(b.dataset.bx));
    $$("[data-tira]").forEach(b => b.onclick = () => { const m = b.dataset.tira; S.mesas = S.mesas.filter(x => x !== m); salvar(); toast(textoMesa(m) + " removida", () => { S.mesas.push(m); salvar() }) });
  }
  $("#dQR").ontoggle = pintaQR;
  $("#qCria").onsubmit = e => {
    e.preventDefault(); let m = limpaMesa($("#qNome").value);
    if (!m) return $("#qNome").focus();
    const n = m.match(/^mesa\s*0*(\d+)$/i) || m.match(/^0*(\d+)$/); if (n) m = n[1];   // "Mesa 7", "07" e "7" sao a mesma
    if (/^[ao][1-5]$/i.test(m)) m = m.toUpperCase();
    if (todasMesas().some(x => [textoMesa(x), textoMesa(x).split(" · ")[0]].some(y => y.toLowerCase() === textoMesa(m).toLowerCase()))) return toast(textoMesa(m) + " já tem QR code.");
    S.mesas = (S.mesas || []).concat(m); $("#qNome").value = ""; salvar(); toast("QR code criado: " + textoMesa(m));
  };
  /* cartao pronto para imprimir (1000x1400) */
  async function baixaQR(m) {
    try { await document.fonts.load('80px "Pirata One"'); await document.fonts.load('700 40px "DM Sans"') } catch (e) {}
    const c = document.createElement("canvas"); c.width = 1000; c.height = 1400; const x = c.getContext("2d");
    const caixa = (a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath() };
    x.fillStyle = "#120d0a"; x.fillRect(0, 0, 1000, 1400); x.fillStyle = "#f1e3c4"; caixa(50, 50, 900, 1300, 40); x.fill();
    x.strokeStyle = "#2b1d12"; x.lineWidth = 4; caixa(80, 80, 840, 1240, 28); x.stroke();
    try { const im = new Image(); im.src = "../comum/agua-viva.png"; await im.decode(); x.drawImage(im, 420, 105, 160, 160) } catch (e) {}
    x.textAlign = "center"; x.fillStyle = "#2b1d12"; x.font = '104px "Pirata One"'; x.fillText("Luau Vintage", 500, 365);
    const [nome, lugar] = textoMesa(m).split(" · "); let f = 58; do { x.font = "700 " + f + 'px "DM Sans"'; f -= 2 } while (x.measureText(nome).width > 700);
    const w = Math.max(380, x.measureText(nome).width + 90); x.fillStyle = "#c2471a"; caixa(500 - w / 2, 410, w, 96, 48); x.fill(); x.fillStyle = "#fff"; x.textBaseline = "middle"; x.fillText(nome, 500, 460); x.textBaseline = "alphabetic";
    x.fillStyle = "#2b1d12"; if (lugar) { x.font = '500 32px "DM Sans"'; x.fillText(lugar, 500, 552) }
    const q = qrcode(0, "M"); q.addData(linkMesa(m)); q.make(); const t = q.getModuleCount(), u = Math.floor(500 / t), o = 500 - t * u / 2;
    x.fillStyle = "#fff"; caixa(215, 580, 570, 570, 24); x.fill(); x.fillStyle = "#1c120a";
    for (let r = 0; r < t; r++) for (let k = 0; k < t; k++) if (q.isDark(r, k)) x.fillRect(o + k * u, 865 - t * u / 2 + r * u, u, u);
    x.fillStyle = "#2b1d12"; x.font = '700 46px "DM Sans"'; x.fillText("Escaneie e peça", 500, 1220); x.font = '400 30px "DM Sans"'; x.fillStyle = "#6b5236"; x.fillText("@" + D.instagram, 500, 1275);
    const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = "luau-qr-" + textoMesa(m).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").toLowerCase() + ".png"; document.body.appendChild(a); a.click(); a.remove();
  }
  $("#zerar").onclick = () => { abrir('<h2>Zerar os testes?</h2><p class="sub">Apaga os pedidos e volta o cardápio ao original neste navegador.</p><button class="btn sec" data-fecha>Voltar</button><button class="btn perigo" data-z>Zerar</button>'); $("#folha [data-z]").onclick = () => { S = novoEstado(); meus = []; exemplo = null; cad = null; depois = false; gravar(":cad", null); gravar(":depois", false); form.nome = ""; gravar(":meus", meus); sacola = []; fechar(); salvar() } };

  function login() {
    abrir('<h2>Área do dono</h2><p class="sub">Digite o PIN. Na demonstração é 1234.</p><input id="pin" type="password" inputmode="numeric" maxlength="8" aria-label="PIN"><button class="btn" data-ok>Entrar</button>');
    const ok = () => { if ($("#pin").value === D.pin) { dono = true; try { sessionStorage.setItem(KEY + ":dono", "1") } catch (e) {} fechar(); pinta(); ir("painel") } else { $("#pin").value = ""; $("#pin").placeholder = "PIN errado" } };
    $("#folha [data-ok]").onclick = ok; $("#pin").onkeydown = e => { if (e.key === "Enter") ok() }; $("#pin").focus({ preventScroll: true });
  }
  function sair() { dono = false; try { sessionStorage.removeItem(KEY + ":dono") } catch (e) {} if (location.hash) history.replaceState(history.state, "", location.pathname + location.search); pinta(); ir("cardapio") }
  $("#irPainel").onclick = () => ir("painel"); $("#sairDono").onclick = $("#sair2").onclick = sair;
  $("#areaDono").onclick = () => dono ? ir("painel") : login();

  /* ---------- navegacao ---------- */
  function ligaIr(el) { el.querySelectorAll("[data-ir]").forEach(b => b.onclick = () => ir(b.dataset.ir)) }
  function ir(t) {
    if (t === "painel" && !dono) return login();
    mostra(t); historico();
  }
  function mostra(t) {
    if (buscando) { buscando = false; $("#busca").classList.remove("on") }
    tela = t; $$(".tela").forEach(x => x.classList.toggle("on", x.id === "t-" + t)); $("#topo").hidden = t !== "cardapio"; pintaNav(); scrollTo(0, 0);
  }
  function pintaNav() {
    const q = qtdSacola(), ativos = S.pedidos.filter(p => meus.includes(p.id) && p.st < 3).length, novos = S.pedidos.filter(p => p.st === 0).length + (S.chamados || []).filter(x => !x.ok).length;
    $$("nav [data-ir]").forEach(b => b.classList.toggle("on", b.dataset.ir === tela));
    const b = (el, n) => { el.querySelector(".badge").textContent = n; el.querySelector(".badge").hidden = !n };
    b($("#nSac"), q); b($("#nPed"), ativos); b($("#nPai"), novos);
    $("#nSac").classList.toggle("cheia", q > 0 && tela !== "sacola"); $("#nSac span").textContent = q ? fmt(totSacola()) : "Sacola";
    if (q > qAntes) { const s = $("#nSac svg"); s.classList.remove("pula"); void s.getBoundingClientRect(); s.classList.add("pula") } qAntes = q;
    moveBarra();
  }
  let qAntes = 0;

  /* ---------- barra liquida: o recorte desliza e a bolinha mergulha e volta na aba tocada ---------- */
  let bx = null, balvo = null, bid = 0, bl = 0;
  const onda = x => "M-90 22H" + (x - 58) + "C" + (x - 34) + " 22 " + (x - 36) + " 60 " + x + " 60S" + (x + 34) + " 22 " + (x + 58) + " 22H" + (bl + 90) + "V140H-90Z";
  function desenha(x, y, px) { $("#onda").setAttribute("d", onda(x)); $("#bola").style.transform = "translate(" + (px - 26) + "px," + y + "px)" }
  function moveBarra(ja) {
    const n = $("#barra"), b = $("nav [data-ir].on"); if (!b || !n.offsetWidth) return;
    const novoL = n.offsetWidth, rc = b.getBoundingClientRect(), x = rc.left + rc.width / 2, icone = () => { $("#bola").innerHTML = b.querySelector("svg").outerHTML; $("#bola svg").classList.add("risca") };
    if (balvo === x && bl === novoL && !ja) return;
    bl = novoL; $("#ondaSvg").setAttribute("viewBox", "0 0 " + bl + " 100"); balvo = x; const id = ++bid;
    if (bx === null || ja || matchMedia("(prefers-reduced-motion: reduce)").matches) { bx = x; icone(); return desenha(x, 0, x) }
    const de = bx, t0 = performance.now(), T = 560; let trocou = false;
    const sua = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, salta = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
    (function q(agora) {
      if (id !== bid) return; const t = Math.min(1, Math.max(0, (agora - t0) / T)); bx = de + (x - de) * sua(Math.min(1, t / .8));
      if (t >= .45 && !trocou) { trocou = true; icone() }
      const y = t < .38 ? 76 * Math.pow(t / .38, 2) : t < .45 ? 76 : 76 * (1 - salta((t - .45) / .55));
      desenha(bx, y, t < .42 ? de : bx); if (t < 1) requestAnimationFrame(q); else bx = x;
    })(t0);
  }
  addEventListener("resize", () => moveBarra(true));

  function pinta() { document.body.classList.toggle("dono", dono); pintaCardapio(); pintaSacola(); pintaPedidos(); pintaGarcom(); pintaNav(); if (dono) { pintaFila(); pintaProdutos(); pintaQR(); pintaVendas(); pintaClientes(); pintaAval(); mostraAba() } }

  addEventListener("storage", e => {
    if (e.key !== KEY) return;
    const antes = S.pedidos.map(p => ({ id: p.id, st: p.st, foi: p.itens.map(i => !!i.foi) })); antes.chamados = copia(S.chamados || []);
    S = ler("", null) || novoEstado();
    const tudo = S.pedidos.concat(S.chamados || []), novo = tudo.find(p => !p.st && !p.ok && !vistos.has(p.id)); tudo.forEach(p => vistos.add(p.id));
    pinta(); if (dono && novo) sino(novo);
    if (dono) S.pedidos.filter(p => p.st === 4 && p.quemCancelou === "cliente").forEach(p => { const a = antes.find(x => x.id === p.id); if (a && a.st !== 4) { $("#sino").classList.remove("on"); toast("#" + p.cod + " cancelado pelo cliente · " + nomeMesa(p.mesa).split(" · ")[0]) } }); avisaCliente(antes);
  });

  /* aberto/fechado de verdade, pelo dia e pela hora */
  function status() {
    const d = new Date(), dia = D.horario.dias.includes(d.getDay()), h = d.getHours(), on = dia && h >= D.horario.abre && h < D.horario.fecha;
    $("#dot").classList.toggle("off", !on);
    $("#aberto").textContent = on ? "Aberto agora" : "Fechado · " + (dia && h < D.horario.abre ? "abre hoje às " : "abre " + D.horario.curto + ", ") + D.horario.abre + "h";
  }
  status(); setInterval(status, 60000);
  $("#info").onclick = $("#nomeInfo").onclick = () => abrir("<h2>Luau Vintage Espetaria</h2><dl class='info'><dt>Funcionamento</dt><dd>" + D.horario.texto + "</dd><dt>Onde fica</dt><dd>" + D.endereco + "</dd><dt>Bom saber</dt><dd>" + D.recado + "</dd></dl>" +
    '<div class="dois"><a class="btn sec" target="_blank" rel="noopener" href="' + D.rota.waze + '">Ir pelo Waze</a><a class="btn sec" target="_blank" rel="noopener" href="' + D.rota.maps + '">Google Maps</a></div><a class="btn sec" target="_blank" rel="noopener" href="https://wa.me/' + D.whats + '">Falar no WhatsApp</a><button class="btn" data-fecha>Fechar</button>');
  function pintaChip() { const m = mesaQR || form.mesa; $("#mesa").hidden = !m; $("#mesa").textContent = m ? textoMesa(m).split(" · ")[0] : "" }
  pintaChip();
  document.addEventListener("visibilitychange", () => { if (!document.hidden && confereMesa()) { pintaChip(); pintaSacola(); pintaGarcom() } });
  history.replaceState({ luau: 0 }, "");
  ligaIr(document.querySelector("nav")); pinta(); ir("cardapio");
  if (location.hash === "#dono") ir("painel");
})();
