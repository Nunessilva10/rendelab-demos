/* App do entregador: uma entrega por vez, botão grande, tudo que precisa levar e trazer */
(function () {
  let id = guarda.ler("entregador", ""), vs = guarda.ler("entregadorV", 0), D = null;
  const sai = () => { id = ""; guarda.gravar("entregador", ""); const a = $("#aviso"); if (a) a.remove() };
  const mapaUrl = p => "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + encodeURIComponent(p.end.coord ? p.end.coord.join(",") : p.end.rua + ", " + p.end.num + ", " + p.end.bairro + ", Paulista, PE");
  const vazios = l => l.reduce((a, p) => a + p.itens.reduce((s, i) => s + (i.modo === "troca" ? i.qtd : 0), 0), 0);
  const plural = (n, a, b) => n + " " + (n === 1 ? a : b);
  function itens(p) { return '<ul class="carga">' + p.itens.map(i => '<li><b>' + i.qtd + "</b><span>" + esc(i.nome) + "<small>" + ({ troca: "Trazer " + plural(i.qtd, "vazio", "vazios"), novo: "Vasilhame novo, não tem volta", fardo: "Fardo fechado" })[i.modo] + '</small></span><i class="' + i.modo + '">' + ({ troca: "Troca", novo: "Novo", fardo: "Fardo" })[i.modo] + "</i></li>").join("") + "</ul>" }
  function cobra(p) { const t = p.pag.troco; return '<div class="cobra ' + p.pag.tipo + '"><span>' + ico({ pix: "pix", dinheiro: "cash", cartao: "card" }[p.pag.tipo], 22) + "</span><span><small>Receber em " + { pix: "Pix", dinheiro: "dinheiro", cartao: "cartão" }[p.pag.tipo] + "</small><b>" + fmt(p.total) + "</b></span>" + (p.pag.tipo === "dinheiro" ? "<em>" + (t > p.total ? "Leve " + fmt(t - p.total) + " de troco" : "Sem troco") + "</em>" : p.pag.tipo === "cartao" ? "<em>Leve a maquininha</em>" : "") + "</div>" }

  function cartao(p) {
    const rua = p.st === "rota";
    return '<div class="card entrega' + (rua ? " narua" : "") + '"><div class="topo"><span>Pedido ' + p.num + '</span><span class="st ' + p.st + '">' + (rua ? "Na rua" : "Pronto para sair") + '</span></div><h3 class="dest">' + esc(p.end.rua) + ", " + esc(p.end.num) + '</h3><p class="sub">' + (localEnd(p.end) ? "<b>" + esc(localEnd(p.end)) + "</b>, " : "") + esc(p.end.bairro) + (p.end.ref ? ". " + esc(p.end.ref) : "") + "</p>" + (p.quando.tipo === "agendado" ? '<p class="alerta">' + ico("calendar", 17) + "Agendado: " + quandoTxt(p.quando) + "</p>" : "") +
      '<div class="atalhos"><a class="btn sec" href="' + esc(mapaUrl(p)) + '" target="_blank" rel="noopener noreferrer">' + ico("navigation", 19) + 'Ver rota</a><button class="btn sec" data-a="falar" data-id="' + p.id + '">' + ico("whatsapp", 19) + esc(p.nome.split(" ")[0]) + "</button></div>" + itens(p) + cobra(p) +
      (rua && !p.perto ? '<button class="btn sec" data-a="chegando" data-id="' + p.id + '">' + ico("bell", 19) + "Avisar que estou chegando</button>" : "") + (rua ? '<button class="btn ok grande" data-a="entreguei" data-id="' + p.id + '">' + ico("check", 24) + 'Entreguei</button><button class="lnk" data-a="naoDeu" data-id="' + p.id + '">Não consegui entregar</button>' : '<button class="btn grande" data-a="sair" data-id="' + p.id + '">' + ico("bike", 24) + "Saí para entrega</button>") + "</div>";
  }
  function pintaEntregas() {
    const rua = D.meus.filter(p => p.st === "rota").sort((a, b) => a.saiu - b.saiu), fila = D.meus.filter(p => p.st === "separado").sort((a, b) => a.criado - b.criado), carga = {};
    D.meus.forEach(p => p.itens.forEach(i => carga[i.nome] = (carga[i.nome] || 0) + i.qtd));
    $("#entregas").innerHTML = (D.meus.length > 1 ? '<div class="card namoto"><h3>Para levar na moto</h3><div class="ops">' + Object.entries(carga).map(([n, q]) => '<span class="op fixo"><b>' + q + "</b> " + esc(n) + "</span>").join("") + "</div></div>" : "") +
      rua.concat(fila).map(cartao).join("") + (D.meus.length ? "" : '<div class="card vazio">' + ico("bike", 44) + "<b>Nada na sua fila</b><p>Quando a loja mandar uma entrega, ela aparece aqui com som.</p></div>") +
      (D.livres.length ? "<h2>Esperando entregador</h2>" + D.livres.map(p => '<div class="card livre"><span class="n"><b>' + esc(p.bairro) + "</b><small>" + esc(resumo(p)) + "</small>" + (p.ocorr ? '<small class="oc">' + esc(p.ocorr) + "</small>" : "") + '</span><button class="mini" data-a="pegar" data-id="' + p.id + '">Pegar</button></div>').join("") : "");
  }
  function pintaFeitas() {
    $("#feitas").innerHTML = D.feitos.length ? D.feitos.map(p => '<div class="card livre"><span class="n"><b>' + hora(p.fim) + ", " + esc(p.bairro) + "</b><small>" + esc(p.nome) + ": " + esc(resumo(p)) + "</small>" + (p.semCodigo ? '<small class="oc">Sem código: ' + esc(p.semCodigo) + "</small>" : "") + '</span><span class="dir"><b>' + fmt(p.total) + "</b><small>" + (p.nota ? estrelas(p.nota) : paga(p)) + "</small></span></div>").join("") + '<p class="leg">Depois de entregue, o telefone e o endereço do cliente somem daqui.</p>' : '<div class="card vazio">' + ico("checkCircle", 44) + "<b>Nenhuma entrega hoje</b><p>As entregas feitas ficam aqui até o fim do dia.</p></div>";
  }
  function pintaAcerto() {
    const s = t => D.feitos.filter(p => p.pag.tipo === t).reduce((a, p) => a + p.total, 0), v = {}; D.feitos.forEach(p => p.itens.forEach(i => { if (i.modo === "troca") v[i.nome] = (v[i.nome] || 0) + i.qtd }));
    $("#acerto").innerHTML = '<div class="card grandao"><small>Dinheiro para entregar na loja</small><strong>' + fmt(s("dinheiro")) + '</strong><p>Sem contar o troco que você levou.</p></div><div class="card"><h3>Vasilhames vazios para devolver</h3>' + (vazios(D.feitos) ? Object.entries(v).map(([n, q]) => '<div class="linha"><span class="n"><b>' + esc(n) + '</b></span><b class="num">' + q + "</b></div>").join("") : '<p class="sub">Nenhum por enquanto.</p>') + '</div><div class="card"><h3>Hoje</h3>' + [["Entregas feitas", D.feitos.length], ["Recebido em Pix", fmt(s("pix"))], ["Recebido no cartão", fmt(s("cartao"))]].map(([a, b]) => '<div class="linha"><span class="n">' + a + "</span><b>" + b + "</b></div>").join("") + "</div>";
  }

  function entreguei(b) {
    const p = D.meus.find(x => x.id === b.dataset.id); if (!p) return; let cod = "";
    if (!D.pedeCodigo || p.tel) { abrir("<h2>Confirmar entrega</h2>" + cobra(p) + '<button class="btn ok grande" id="simE">Recebi e entreguei</button><button class="btn sec" data-a="fechar">Voltar</button>', "Confirmar entrega"); $("#simE").onclick = () => { if (tenta(() => api.entregar(id, p.id, "", ""), "Entrega concluída!")) fechar() }; return }
    abrir('<div class="centro"><h2>Peça o código ao cliente</h2><p class="sub">São 4 números que aparecem no app dele.</p><div class="digitos" aria-live="polite">' + "<i></i>".repeat(4) + '</div></div><div class="teclado">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "x"].map(n => n === "" ? "<span></span>" : '<button data-k="' + n + '"' + (n === "x" ? ' aria-label="Apagar">' + ico("chevronLeft", 26) : ">" + n) + "</button>").join("") + "</div>" + cobra(p) + '<button class="lnk" id="semcod">Cliente está sem o código</button>', "Código da entrega");
    const ve = () => $$("#folha .digitos i").forEach((x, i) => { x.textContent = cod[i] || ""; x.classList.toggle("on", i === cod.length) }); ve();
    $$("#folha [data-k]").forEach(x => x.onclick = () => {
      if (x.dataset.k === "x") { cod = cod.slice(0, -1); return ve() } if (cod.length > 3) return; cod += x.dataset.k; ve();
      if (cod.length === 4) setTimeout(() => { if (tenta(() => api.entregar(id, p.id, cod, ""), "Entrega concluída!")) fechar(); else { cod = ""; const d = $("#folha .digitos"); if (d) { d.classList.remove("falta"); void d.offsetWidth; d.classList.add("falta"); ve() } } }, 160);
    });
    $("#semcod").onclick = () => motivos("Por que está sem o código?", "Fica registrado no painel da loja.", ["Celular descarregado", "Outra pessoa recebeu", "Pediu por telefone"], m => tenta(() => api.entregar(id, p.id, "", m), "Entrega concluída sem código."));
  }
  function motivos(t, s, l, f) { abrir("<h2>" + t + '</h2><p class="sub">' + s + '</p><div class="escolhas">' + l.map((m, i) => '<button class="escolha" data-i="' + i + '"><span><b>' + m + "</b></span>" + ico("chevronRight", 18) + "</button>").join("") + '</div><button class="btn sec" data-a="fechar">Voltar</button>', t); $$("#folha [data-i]").forEach(x => x.onclick = () => { if (f(l[+x.dataset.i])) fechar() }) }

  Object.assign(ACOES, { entreguei,
    chegando: b => tenta(() => api.chegando(id, b.dataset.id), "Cliente avisado."),
    entra: b => {
      const e = api.listaEntregadores().find(x => x.id === b.dataset.id); if (!e) return pintaTudo(true);
      abrir('<div class="centro"><h2>Oi, ' + esc(e.nome.split(" ")[0]) + '!</h2><p class="sub">Digite sua senha de 4 números.</p></div><form id="fp4"><label class="so" for="p4">Senha</label><input id="p4" class="codigo oculto" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="••••"><button class="btn">Entrar</button></form><p class="aviso centro">' + (/^e[123]$/.test(e.id) && e.vs === 1 ? "Demonstração: a senha dos três entregadores de exemplo é 1234." : "Esqueceu? Peça para a loja trocar no painel.") + "</p>", "Senha do entregador");
      const vai = () => { if (tenta(() => api.entrar(e.id, $("#p4").value)) === false) { const i = $("#p4"); if (i) { i.value = ""; i.focus() } return } id = e.id; vs = e.vs; guarda.gravar("entregador", id); guarda.gravar("entregadorV", vs); fechar(); mostra("entregas") };
      $("#p4").oninput = x => { x.target.value = api.soNum(x.target.value).slice(0, 4); if (x.target.value.length === 4) vai() }; $("#fp4").onsubmit = x => { x.preventDefault(); vai() }; $("#p4").focus();
    }, troca: () => { abrir('<h2>Sair do turno?</h2><p class="sub">Para voltar, é só digitar a senha.</p><button class="btn" id="simT">Sair</button><button class="btn sec" data-a="fechar">Voltar</button>', "Sair"); $("#simT").onclick = () => { fechar(); sai(); pintaTudo(true) } },
    pegar: b => tenta(() => api.pegar(id, b.dataset.id), "Entrega na sua fila."), sair: b => tenta(() => api.sair(id, b.dataset.id), "Boa entrega! O cliente já vê a moto a caminho."),
    naoDeu: b => { const p = b.dataset.id; motivos("O que aconteceu?", "O pedido volta para a loja decidir.", ["Ninguém em casa", "Endereço não encontrado", "Cliente desistiu"], m => tenta(() => api.naoEntregou(id, p, m), "Pedido devolvido para a loja.")) },
    falar: b => { const p = D.meus.find(x => x.id === b.dataset.id); if (!p) return; const m = "Olá, " + p.nome.split(" ")[0] + "! Sou o entregador do seu pedido " + p.num + ". Já estou chegando."; abrir('<h2>Falar com ' + esc(p.nome.split(" ")[0]) + '</h2><p class="sub">' + esc(telBonito(p.zap)) + '</p><div class="balao">' + esc(m) + '</div><p class="aviso">Demonstração: na versão de verdade o botão abre o WhatsApp com essa mensagem pronta.</p><button class="btn" data-a="fechar">Entendi</button>', "Falar com o cliente") } });

  comeca("entregas", () => {
    const l = api.listaEntregadores(); if (id && !l.some(e => e.id === id && e.vs === vs)) sai(); document.body.classList.toggle("fora", !id);
    if (!id) { $("#entrada").innerHTML = '<img class="marca" src="icones/entregador.svg" alt=""><h1>Quem vai rodar hoje?</h1><div class="escolhas">' + l.map(e => '<button class="escolha" data-a="entra" data-id="' + esc(e.id) + '"><span class="bol">' + esc(e.nome[0]) + "</span><span><b>" + esc(e.nome) + "</b><small>" + esc(e.veiculo) + "</small></span>" + ico("chevronRight", 18) + "</button>").join("") + '</div><p class="leg">Cada um entra com a própria senha. Quem cadastra é a loja, no painel.</p>'; return }
    D = api.doEntregador(id); Avisos.confere("ent:" + id, () => ir("entregas"));
    $("#ola").textContent = "Oi, " + D.eu.nome.split(" ")[0] + "!"; $("#resumo").textContent = D.meus.length ? plural(D.meus.length, "entrega na fila", "entregas na fila") : "Fila limpa por enquanto"; $("#ini").textContent = D.eu.nome[0];
    ({ entregas: pintaEntregas, feitas: pintaFeitas, acerto: pintaAcerto })[tela]();
  }, [{ id: "entregas", nome: "Entregas", ico: "bike", conta: () => id && D ? D.meus.length : 0 }, { id: "feitas", nome: "Feitas", ico: "checkCircle" }, { id: "acerto", nome: "Acerto", ico: "cash" }]);
})();
