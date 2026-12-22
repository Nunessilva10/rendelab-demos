/* Luau Vintage · logica das duas versoes. <body data-v="A"> = lista rapida, <body data-v="B"> = com fotos.
   Teste: tudo fica salvo so neste navegador (sem banco). */
(function () {
  const D = window.LUAU, V = document.body.dataset.v, IMG = "../comum/img/";
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
  const fmt = n => "R$ " + Number(n).toFixed(2).replace(".", ",").replace(",00", "");
  const ST = ["Recebido", "Em produção", "A caminho", "Entregue", "Cancelado"];
  const INSTA = "https://www.instagram.com/" + D.instagram + "/";
  const ICO_INSTA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6" fill="currentColor"/></svg>';
  const btnInsta = '<a class="btn insta" href="' + INSTA + '" target="_blank" rel="noopener">' + ICO_INSTA + "Seguir o Luau no Instagram</a>";

  /* ---------- guarda ---------- */
  const KEY = "luau6:" + V;
  const ler = (k, d) => { try { const v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : d } catch (e) { return d } };
  const gravar = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)) } catch (e) {} };
  const novoEstado = () => ({ menu: JSON.parse(JSON.stringify(D.menu)), pedidos: [], mesas: [], prox: 101 });
  let S = ler("", null) || novoEstado();
  let meus = ler(":meus", []);
  let sacola = [];                       // [{id, qtd, ops:[], obs}]
  let form = { nome: ler(":nome", ""), obs: "", mesa: "" };
  let tela = "cardapio", dono = false, vistos = new Set(S.pedidos.map(p => p.id));
  try { dono = sessionStorage.getItem(KEY + ":dono") === "1" } catch (e) {}

  /* ---------- mesa: vem do QR. Sem QR, pergunta so na hora de pedir ---------- */
  const limpaMesa = t => String(t || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
  const mesaURL = limpaMesa(new URLSearchParams(location.search).get("mesa"));
  const mesaQR = /^[ao][1-5]$/i.test(mesaURL) ? mesaURL.toUpperCase() : mesaURL || null;
  const MESAS = ["A", "O"].flatMap(l => [1, 2, 3, 4, 5].map(n => l + n));
  const textoMesa = m => /^[AO][1-5]$/.test(m) ? "Mesa 0" + m[1] + (m[0] === "A" ? " · pé na areia" : " · orla") : /^\d+$/.test(m) ? "Mesa " + m.padStart(2, "0") : m;
  const nomeMesa = m => esc(textoMesa(m));
  const todasMesas = () => MESAS.concat(S.mesas || []);

  const item = id => S.menu.find(i => i.id == id);
  const qtdSacola = () => sacola.reduce((a, l) => a + l.qtd, 0);
  const totSacola = () => sacola.reduce((a, l) => a + l.qtd * item(l.id).preco, 0);
  const qtdItem = id => sacola.filter(l => l.id === id).reduce((a, l) => a + l.qtd, 0);
  function limpaSacola() { sacola = sacola.filter(l => l.qtd > 0 && item(l.id) && !item(l.id).esgotado) }
  function salvar() { gravar("", S); pinta() }

  /* ---------- folha, aviso, sino ---------- */
  function abrir(html) { $("#folha").innerHTML = html; $("#modal").classList.add("on"); $("#folha").scrollTop = 0; historico(); $$("#folha [data-fecha]").forEach(b => b.onclick = fechar) }
  function fechar() { $("#modal").classList.remove("on"); historico() }

  /* Botao/gesto de voltar do celular: fecha a folha ou volta ao cardapio, em vez de sair do app */
  const aberta = () => $("#modal").classList.contains("on");
  const nivel = () => (tela !== "cardapio" ? 1 : 0) + (aberta() ? 1 : 0);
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
    while (nivel() > passo()) { if (aberta()) $("#modal").classList.remove("on"); else mostra("cardapio") }
    if (nivel() < passo()) historico();
  });
  $("#modal").onclick = e => { if (e.target.id === "modal") fechar() };
  addEventListener("keydown", e => { if (e.key === "Escape") fechar() });
  let tt;
  function toast(txt, desfazer) {
    const t = $("#toast"); t.innerHTML = "<span>" + esc(txt) + "</span>" + (desfazer ? "<button>Desfazer</button>" : "");
    if (desfazer) t.querySelector("button").onclick = () => { t.classList.remove("on"); desfazer() };
    t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), desfazer ? 6000 : 2600);
  }
  let ts;
  function sino(p) {
    $("#sino").innerHTML = "<span>Pedido novo · " + nomeMesa(p.mesa).split(" · ")[0] + " · " + fmt(p.total).replace(" ", "\u00a0") + "</span><u>ver</u>";
    $("#sino").classList.add("on"); clearTimeout(ts); ts = setTimeout(() => $("#sino").classList.remove("on"), 8000);
    try { navigator.vibrate && navigator.vibrate([200, 100, 200]) } catch (e) {}
    try {
      const a = new (window.AudioContext || window.webkitAudioContext)();
      [880, 1175].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * .18; o.frequency.value = f; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.start(t); o.stop(t + .36) });
    } catch (e) {}
  }
  $("#sino").onclick = () => { $("#sino").classList.remove("on"); ir("painel") };

  /* ---------- cardapio ---------- */
  const foto = i => IMG + (i.foto || D.icones[i.cat] || "cat-espeto.svg");
  const mais = i => i.esgotado ? "" : (qtdItem(i.id) ? '<b class="tem">' + qtdItem(i.id) + "</b>" : "") + '<button class="soma" data-um="' + i.id + '" aria-label="Adicionar um ' + esc(i.nome) + '">+</button>';
  function poe(id, q) { const l = sacola.find(x => x.id === id && !x.ops.length && !x.obs); l ? l.qtd += q : sacola.push({ id, qtd: q, ops: [], obs: "" }) }
  function pintaCardapio() {
    const cats = D.categorias.filter(c => S.menu.some(i => i.cat === c));
    const barra = '<div class="cats">' + cats.map((c, n) => '<button class="cat' + (n ? "" : " on") + '" data-cat="' + n + '">' + c + "</button>").join("") + "</div>";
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
    $$("[data-cat]").forEach(b => b.onclick = () => {
      $$("[data-cat]").forEach(x => x.classList.toggle("on", x === b));
      document.getElementById("c" + b.dataset.cat).scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $$("[data-soma]").forEach(b => b.onclick = () => { const id = +b.dataset.soma, l = sacola.find(x => x.id === id); l ? l.qtd++ : sacola.push({ id, qtd: 1, ops: [], obs: "" }); mudouSacola() });
    $$("[data-menos]").forEach(b => b.onclick = () => { sacola.find(x => x.id === +b.dataset.menos).qtd--; mudouSacola() });
    $$("[data-um]").forEach(b => b.onclick = () => { const id = +b.dataset.um; poe(id, 1); mudouSacola(); toast("1x " + item(id).nome + " na sacola", () => { const l = sacola.find(x => x.id === id && !x.ops.length && !x.obs); if (l) l.qtd--; mudouSacola() }) });
    $$("[data-ver]").forEach(b => b.onclick = () => { const i = item(b.dataset.ver); i.esgotado ? toast(i.nome + " esgotou por hoje.") : ficha(i) });
  }
  function mudouSacola() {
    limpaSacola();
    const dx = $("#menu .dest") ? $("#menu .dest").scrollLeft : 0, x = $("#menu .cats") ? $("#menu .cats").scrollLeft : 0, on = $("#menu .cat.on") ? $("#menu .cat.on").dataset.cat : "0";
    pintaCardapio(); $("#menu .cats").scrollLeft = x; if ($("#menu .dest")) $("#menu .dest").scrollLeft = dx; $$("#menu .cat").forEach(c => c.classList.toggle("on", c.dataset.cat === on));
    pintaSacola(); pintaNav();
  }

  /* ficha do item (versao B) */
  function ficha(i) {
    let q = 1; const ops = i.opcoes || D.opcoes[i.cat] || [], sel = new Set();
    const ponto = ops.includes("Ao ponto");
    abrir('<img class="heroi" src="' + foto(i) + '" alt=""><h2 style="margin-top:14px">' + esc(i.nome) + '</h2><p class="sub" style="margin:0">' + (i.obs ? esc(i.obs) : "") + '</p>' +
      (ops.length ? "<label>Como você prefere?</label><div class='ops'>" + ops.map(o => '<button class="op" data-op="' + o + '">' + o + "</button>").join("") + "</div>" : "") +
      '<label for="fobs">Observação (opcional)</label><input id="fobs" maxlength="100" placeholder="Escreva aqui se precisar">' +
      '<div class="rod"><div class="step"><button class="mm" data-q="-1" aria-label="Menos um">−</button><span class="qt">1</span><button class="mm" data-q="1" aria-label="Mais um">+</button></div><button class="btn" data-add></button></div><button class="btn sec" data-fecha>Voltar ao cardápio</button>');
    const f = $("#folha"), upd = () => { f.querySelector(".qt").textContent = q; f.querySelector("[data-add]").textContent = "Adicionar · " + fmt(i.preco * q) };
    f.querySelectorAll("[data-q]").forEach(b => b.onclick = () => { q = Math.max(1, q + +b.dataset.q); upd() });
    f.querySelectorAll("[data-op]").forEach(b => b.onclick = () => {
      const o = b.dataset.op, tinha = sel.has(o); if (ponto) { sel.clear(); f.querySelectorAll(".op").forEach(x => x.classList.remove("on")) }
      tinha ? sel.delete(o) : sel.add(o); b.classList.toggle("on", !tinha);
    });
    f.querySelector("[data-add]").onclick = () => {
      const obs = $("#fobs").value.trim(), o = [...sel];
      const igual = sacola.find(l => l.id === i.id && l.obs === obs && l.ops.join() === o.join());
      igual ? igual.qtd += q : sacola.push({ id: i.id, qtd: q, ops: o, obs });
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
    c.innerHTML = '<div class="card">' + sacola.map((l, n) => { const i = item(l.id), ex = l.ops.concat(l.obs || []).join(", ");
      return '<div class="linha"><div class="n">' + esc(i.nome) + "<small>" + fmt(i.preco * l.qtd) + (ex ? " · " + esc(ex) : "") + '</small></div><button class="mm" data-l="' + n + '" data-d="-1" aria-label="Tirar um">−</button><span class="qt">' + l.qtd + '</span><button class="mm" data-l="' + n + '" data-d="1" aria-label="Mais um">+</button></div>' }).join("") +
      '<div class="total"><span>Total</span><span>' + fmt(totSacola()) + "</span></div></div>" +
      '<div class="card">' + (mesaQR ? '<div class="chipmesa" style="margin:0">' + nomeMesa(mesaQR) + "</div>" :
        '<label for="fmesa" style="margin-top:0">Em qual mesa você está?</label><select id="fmesa"><option value="">Escolha sua mesa</option>' + todasMesas().map(m => '<option value="' + esc(m) + '"' + (form.mesa === m ? " selected" : "") + ">" + nomeMesa(m) + "</option>").join("") + "</select>") +
      '<label for="fnome">Seu nome (opcional)</label><input id="fnome" maxlength="30" autocomplete="given-name" value="' + esc(form.nome) + '">' +
      '<label for="fobsp">Observação do pedido (opcional)</label><textarea id="fobsp" rows="2" maxlength="200" placeholder="Ex.: carne bem passada">' + esc(form.obs) + "</textarea>" +
      '<button class="btn" id="enviar">Enviar pedido · ' + fmt(totSacola()) + '</button><button class="btn sec" data-ir="cardapio">Voltar ao cardápio</button></div>';
    c.querySelectorAll("[data-l]").forEach(b => b.onclick = () => { sacola[+b.dataset.l].qtd += +b.dataset.d; mudouSacola() });
    $("#fnome").oninput = e => form.nome = e.target.value; $("#fobsp").oninput = e => form.obs = e.target.value;
    if ($("#fmesa")) $("#fmesa").onchange = e => form.mesa = e.target.value;
    $("#enviar").onclick = enviar; ligaIr(c);
  }
  function enviar() {
    const mesa = mesaQR || form.mesa;
    if (!mesa) { $("#fmesa").focus(); return toast("Escolha sua mesa para o pedido chegar até você.") }
    const p = { id: Date.now() + "-" + Math.random().toString(36).slice(2, 7), cod: String(S.prox++), mesa, nome: form.nome.trim(), obs: form.obs.trim(), total: totSacola(), st: 0, pago: "nao", em: Date.now(),
      itens: sacola.map(l => ({ nome: item(l.id).nome, qtd: l.qtd, ex: l.ops.concat(l.obs || []).join(", ") })) };
    S.pedidos.unshift(p); vistos.add(p.id); meus.unshift(p.id); gravar(":meus", meus = meus.slice(0, 20)); gravar(":nome", p.nome);
    sacola = []; form.obs = ""; salvar(); ir("pedidos");
    abrir('<div class="centro"><div class="okk">✓</div><h2>Pedido enviado!</h2><p class="sub">Pedido #' + p.cod + " · " + nomeMesa(mesa) + '</p></div><p class="aviso centro">Já chegou no painel do Luau. Como você quer pagar?</p><button class="btn" data-pix>Pagar agora com Pix · ' + fmt(p.total) + '</button><button class="btn sec" data-final>Pagar no final</button>');
    $("#folha [data-pix]").onclick = () => pix(p.id); $("#folha [data-final]").onclick = () => obrigado("Tudo certo!", "Você paga no final, direto com o Luau. Acompanhe o andamento aqui no app.");
  }
  function obrigado(t, txt) {
    abrir('<div class="centro"><div class="logo"><img src="../comum/agua-viva.png" alt=""></div><h2>' + t + '</h2><p class="sub">' + txt + "</p></div>" + btnInsta + '<button class="btn sec" data-fecha>Acompanhar meu pedido</button>');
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
    $("#folha [data-paguei]").onclick = () => { const a = S.pedidos.find(x => x.id === id); if (a && a.pago === "nao") a.pago = "informado"; salvar(); obrigado("Obrigado!", "O Luau confirma seu Pix no painel. Aproveite e siga a gente:") };
  }

  /* ---------- pedidos do cliente ---------- */
  const lista = p => "<ul>" + p.itens.map(i => "<li>" + i.qtd + "× " + esc(i.nome) + (i.ex ? "<small>" + esc(i.ex) + "</small>" : "") + "</li>").join("") + "</ul>" + (p.obs ? '<p class="nota">Obs.: ' + esc(p.obs) + "</p>" : "");
  const hora = t => new Date(t).toTimeString().slice(0, 5);
  function pintaPedidos() {
    const c = $("#pedidos"), l = S.pedidos.filter(p => meus.includes(p.id));
    c.innerHTML = (l.length ? l.map(p => '<div class="ped"><div class="top"><b>Pedido #' + p.cod + '</b><span class="st s' + p.st + '">' + ST[p.st] + '</span></div><p class="meta">' + nomeMesa(p.mesa) + " · " + hora(p.em) + " · " + fmt(p.total) + "</p>" +
      (p.st < 4 ? '<div class="passos">' + ST.slice(0, 4).map((s, n) => '<span class="' + (n <= p.st ? "on" : "") + '"><i></i>' + s + "</span>").join("") + "</div>" : "") + lista(p) +
      (p.st === 4 ? '<span class="pg">Fale com a equipe do Luau</span>' : p.pago === "confirmado" ? '<span class="pg c">Pago ✓</span>' : p.pago === "informado" ? '<span class="pg i">Pix enviado, aguardando o Luau</span>' : '<button class="mini" data-pagar="' + p.id + '">Pagar com Pix · ' + fmt(p.total) + "</button>") + "</div>").join("")
      : '<div class="card vazio"><b>Nenhum pedido ainda</b>Quando você pedir, o andamento aparece aqui.</div>') +
      '<button class="btn sec" data-ir="cardapio">Voltar ao cardápio</button>' + (l.length ? btnInsta : "");
    c.querySelectorAll("[data-pagar]").forEach(b => b.onclick = () => pix(b.dataset.pagar)); ligaIr(c);
  }

  /* ---------- painel do dono ---------- */
  function pintaFila() {
    const ab = S.pedidos.filter(p => p.st < 3).sort((a, b) => a.em - b.em), novos = ab.filter(p => !p.st).length;
    $("#bNovos").textContent = novos; $("#bNovos").hidden = !novos;
    $("#fila").innerHTML = ab.length ? ab.map(p => '<div class="ped' + (p.st ? "" : " novo") + '"><div class="top"><b>' + nomeMesa(p.mesa) + '</b><span class="st s' + p.st + '">' + ST[p.st] + '</span></div><div class="top"><p class="meta">#' + p.cod + (p.nome ? " · " + esc(p.nome) : "") + " · " + hora(p.em) + " · " + fmt(p.total) + '</p><button class="mais" data-mais="' + p.id + '" aria-label="Mais opções do pedido ' + p.cod + '">⋯</button></div>' + lista(p) +
      '<div class="top"><button class="mini" data-av="' + p.id + '">' + ["✔ Aceitar e produzir", "Saiu para a mesa", "Marcar entregue"][p.st] + "</button>" +
      (p.pago === "confirmado" ? '<span class="pg c">Pago ✓</span>' : p.pago === "informado" ? '<button class="mini pix" data-conf="' + p.id + '">Pix informado · confirmar</button>' : '<span class="pg">Paga no final</span>') + "</div></div>").join("")
      : '<p class="aviso">Nenhum pedido aberto. Quando um cliente finalizar, ele aparece aqui na hora.</p>';
    const muda = (id, campo, v, msg) => { const p = S.pedidos.find(x => x.id === id), antes = p[campo]; p[campo] = v; salvar(); toast(msg, () => { const q = S.pedidos.find(x => x.id === id); if (q) q[campo] = antes; salvar() }) };
    $$("[data-av]").forEach(b => b.onclick = () => { const p = S.pedidos.find(x => x.id === b.dataset.av); muda(p.id, "st", p.st + 1, "#" + p.cod + ": " + ST[p.st + 1]) });
    $$("[data-conf]").forEach(b => b.onclick = () => muda(b.dataset.conf, "pago", "confirmado", "Pix confirmado"));
    $$("[data-mais]").forEach(b => b.onclick = () => { const p = S.pedidos.find(x => x.id === b.dataset.mais);
      abrir("<h2>Pedido #" + p.cod + "</h2><p class='sub'>" + nomeMesa(p.mesa) + " · " + fmt(p.total) + '</p><button class="btn sec" data-fecha>Voltar ao painel</button><button class="btn sec" style="color:#ffb4ae" data-c>Cancelar este pedido</button>');
      $("#folha [data-c]").onclick = () => { abrir("<h2>Cancelar mesmo?</h2><p class='sub'>O pedido #" + p.cod + " da " + nomeMesa(p.mesa) + " sai da fila e o cliente vê como cancelado." + (p.pago !== "nao" ? " O cliente já informou o Pix: combine a devolução." : "") + '</p><button class="btn" data-fecha>Não, manter o pedido</button><button class="btn perigo" data-sim>Sim, cancelar</button>');
        $("#folha [data-sim]").onclick = () => { fechar(); muda(p.id, "st", 4, "#" + p.cod + " cancelado") } } });
    const hoje = S.pedidos.filter(p => new Date(p.em).toDateString() === new Date().toDateString());
    $("#kAb").textContent = ab.length; $("#kEn").textContent = hoje.filter(p => p.st === 3).length; $("#kTo").textContent = fmt(hoje.filter(p => p.st < 4).reduce((a, p) => a + p.total, 0));
    const fim = S.pedidos.filter(p => p.st >= 3);
    $("#fim").innerHTML = fim.length ? fim.map(p => '<div class="toggle"><span>#' + p.cod + " · " + nomeMesa(p.mesa) + " · " + fmt(p.total) + '</span><span class="st s' + p.st + '">' + ST[p.st] + "</span></div>").join("") : '<p class="aviso">Nada finalizado ainda.</p>';
  }
  function pintaProdutos() {
    if ($("#prod").contains(document.activeElement) && document.activeElement.tagName === "INPUT") return;
    $("#esg").innerHTML = S.menu.map(i => '<div class="toggle"><span>' + esc(i.nome) + (i.esgotado ? ' <span class="selo">Esgotado</span>' : "") + '</span><button class="sw' + (i.esgotado ? "" : " on") + '" role="switch" aria-checked="' + !i.esgotado + '" data-esg="' + i.id + '" aria-label="' + esc(i.nome) + ' disponível"></button></div>').join("");
    $("#prod").innerHTML = S.menu.map(i => '<div class="toggle"><span>' + esc(i.nome) + '</span><input inputmode="decimal" data-pr="' + i.id + '" aria-label="Preço de ' + esc(i.nome) + '" value="' + i.preco.toFixed(2).replace(".", ",") + '"></div>').join("");
    $$("[data-esg]").forEach(b => b.onclick = () => { const i = item(b.dataset.esg); i.esgotado = !i.esgotado; salvar() });
    $$("[data-pr]").forEach(b => b.onchange = () => { const v = parseFloat(b.value.replace(",", ".")), i = item(b.dataset.pr); if (v > 0) { i.preco = v; b.blur(); salvar(); toast("Preço atualizado") } else b.value = i.preco.toFixed(2).replace(".", ",") });
  }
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
  $("#zerar").onclick = () => { abrir('<h2>Zerar os testes?</h2><p class="sub">Apaga os pedidos e volta o cardápio ao original neste navegador.</p><button class="btn sec" data-fecha>Voltar</button><button class="btn perigo" data-z>Zerar</button>'); $("#folha [data-z]").onclick = () => { S = novoEstado(); meus = []; gravar(":meus", meus); sacola = []; fechar(); salvar() } };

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
    tela = t; $$(".tela").forEach(x => x.classList.toggle("on", x.id === "t-" + t)); $("#topo").hidden = t !== "cardapio"; pintaNav(); scrollTo(0, 0);
  }
  function pintaNav() {
    const q = qtdSacola(), ativos = S.pedidos.filter(p => meus.includes(p.id) && p.st < 3).length, novos = S.pedidos.filter(p => p.st === 0).length;
    $$("nav [data-ir]").forEach(b => b.classList.toggle("on", b.dataset.ir === tela));
    const b = (el, n) => { el.querySelector(".badge").textContent = n; el.querySelector(".badge").hidden = !n };
    b($("#nSac"), q); b($("#nPed"), ativos); b($("#nPai"), novos);
    $("#nSac").classList.toggle("cheia", q > 0 && tela !== "sacola"); $("#nSac span").textContent = q ? "Sacola · " + fmt(totSacola()) : "Sacola";
  }
  function pinta() { document.body.classList.toggle("dono", dono); pintaCardapio(); pintaSacola(); pintaPedidos(); pintaNav(); if (dono) { pintaFila(); pintaProdutos(); pintaQR() } }

  addEventListener("storage", e => {
    if (e.key !== KEY) return;
    S = ler("", null) || novoEstado();
    const novo = S.pedidos.find(p => !p.st && !vistos.has(p.id)); S.pedidos.forEach(p => vistos.add(p.id));
    pinta(); if (dono && novo) sino(novo);
  });

  const abre = [0, 5, 6].includes(new Date().getDay());
  $("#dot").classList.toggle("off", !abre); $("#aberto").textContent = abre ? "Aberto hoje · 18h às 23h" : "Hoje fechado · abre sex a dom, 18h";
  if (mesaQR) { $("#mesa").textContent = textoMesa(mesaQR); $("#mesa").hidden = false }
  history.replaceState({ luau: 0 }, "");
  ligaIr(document.querySelector("nav")); pinta(); ir("cardapio");
  if (location.hash === "#dono") ir("painel");
})();
