/* Gás & Água do Bairro · regras e dados.
 * ESTE ARQUIVO FAZ O PAPEL DO SERVIDOR. Na versão de verdade cada função daqui vira uma função do banco
 * (Supabase), porque regra que roda no navegador pode ser burlada por quem sabe mexer nele.
 * As telas nunca gravam direto: pedem para a api, e cada app recebe só o que precisa ver. */
const api = (function () {
  const CHAVE = "gasagua:v2:banco", ouvintes = new Set();
  const MIN = 6e4, DIA = 864e5, MAX_QTD = 10, MAX_ABERTOS = 3, MAX_TENTATIVAS = 5;
  const FAIXAS = { manha: { nome: "Manhã", ini: 8, fim: 12 }, tarde: { nome: "Tarde", ini: 13, fim: 17 }, noite: { nome: "Noite", ini: 18, fim: 20 } };
  const PAGAMENTOS = { pix: "Pix na entrega", dinheiro: "Dinheiro", cartao: "Cartão na maquininha" };
  /* posição aproximada de cada bairro, só para o desenho do mapa de demonstração */
  const BAIRROS = { "Janga": [-7.9315, -34.8286], "Pau Amarelo": [-7.9092, -34.8262], "Centro": [-7.9408, -34.8725], "Maranguape I": [-7.9440, -34.8560], "Maranguape II": [-7.9265, -34.8520], "Nobre": [-7.9360, -34.8640], "Engenho Maranguape": [-7.9210, -34.8400], "Conceição": [-7.8930, -34.8260], "Artur Lundgren I": [-7.9480, -34.8850] };

  const erro = c => { throw new Error(c) };
  const uuid = () => crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
  const sorteiaCodigo = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 9000 + 1000);
  const limpa = (t, n) => String(t == null ? "" : t).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const soNum = t => String(t || "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "").slice(0, 11);
  const reais = n => Math.round(Number(n) * 100) / 100;
  const inicioDia = t => new Date(t).setHours(0, 0, 0, 0);
  const chaveDia = t => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") };
  const lugar = b => BAIRROS[b] || BAIRROS["Janga"];

  /* ---------- dados de exemplo ---------- */
  function exemplo() {
    const agora = Date.now(), hoje = inicioDia(agora), h = m => Math.max(hoje + MIN, agora - m * MIN);
    const it = (pid, nome, cat, modo, qtd, preco) => ({ pid, nome, cat, modo, qtd, preco });
    const feito = (num, nome, zap, end, itens, pag, ent, criado, nota) => { const total = itens.reduce((a, i) => a + i.qtd * i.preco, 0); return { id: uuid(), num, cliente: "exemplo-" + num, nome, zap, end, itens, sub: total, taxa: 0, total, quando: { tipo: "agora" }, pag, st: "entregue", ent, codigo: "0000", tent: 0, criado, saiu: criado + 9 * MIN, fim: criado + 27 * MIN, nota, semCodigo: "", ocorr: "" } };
    return {
      v: 3, seq: 1044, seguro: true,
      loja: { nome: "Gás & Água do Bairro", cidade: "Paulista, PE", endereco: "Janga, Paulista, PE", whats: "", modo: "aberta", prazo: 35, taxa: 0, coord: [-7.9412, -34.8435],
        horario: [{ nome: "Segunda a sexta", dias: [1, 2, 3, 4, 5], on: true, abre: "07:00", fecha: "20:00" }, { nome: "Sábado", dias: [6], on: true, abre: "07:00", fecha: "19:00" }, { nome: "Domingo", dias: [0], on: true, abre: "08:00", fecha: "14:00" }] },
      produtos: [
        { id: "p13", cat: "gas", nome: "Botijão P13", obs: "Gás de cozinha, 13 kg", img: "img/p13.jpg", vasilhame: "botijão", preco: 108, completo: 338, on: true },
        { id: "agua20", cat: "agua", nome: "Galão 20 litros", obs: "Água mineral com lacre", img: "img/agua-20l.jpg", vasilhame: "galão", preco: 12, completo: 34, on: true },
        { id: "p45", cat: "gas", nome: "Cilindro P45", obs: "Comércio e condomínio, 45 kg", img: "img/p45.jpg", vasilhame: "cilindro", preco: 420, completo: 1150, on: true },
        { id: "fardo500", cat: "agua", nome: "Fardo 12 x 500 ml", obs: "Garrafinhas sem gás", img: "img/fardo-agua.jpg", vasilhame: "", preco: 18, completo: 0, on: true }
      ],
      entregadores: [{ id: "e1", nome: "Carlos Eduardo", veiculo: "Moto" }, { id: "e2", nome: "Rafael Silva", veiculo: "Moto" }, { id: "e3", nome: "João Vitor", veiculo: "Triciclo de carga" }],
      pedidos: [
        feito(1043, "Dona Lúcia (exemplo)", "", { rotulo: "Casa", rua: "Rua das Acácias", num: "88", bairro: "Pau Amarelo", ref: "" }, [it("agua20", "Galão 20 litros", "agua", "troca", 3, 12)], { tipo: "dinheiro", troco: 50 }, "e1", h(70), { n: 5, tags: ["Chegou rápido"], txt: "" }),
        feito(1042, "Seu Antônio (exemplo)", "", { rotulo: "Casa", rua: "Rua do Coqueiral", num: "12", bairro: "Janga", ref: "" }, [it("p13", "Botijão P13", "gas", "troca", 1, 108)], { tipo: "pix", troco: 0 }, "e1", h(130), { n: 4, tags: ["Entregador educado"], txt: "" })
      ]
    };
  }

  /* ---------- guarda ---------- */
  const bom = b => b && b.v === 3 && b.loja && Array.isArray(b.loja.horario) && Array.isArray(b.produtos) && Array.isArray(b.pedidos) && Array.isArray(b.entregadores);
  let memoria = null;   // se o navegador bloquear a gravação, a demonstração continua nesta aba
  function ler() {
    try { const b = JSON.parse(localStorage.getItem(CHAVE)); if (bom(b)) return b } catch (e) {}
    if (memoria) return memoria; const n = exemplo(); gravar(n); return n;
  }
  function gravar(b) { memoria = b; try { localStorage.setItem(CHAVE, JSON.stringify(b)); memoria = null } catch (e) {} }
  function avisa() { ouvintes.forEach(f => f()) }
  function muda(f) { const b = ler(), r = f(b); gravar(b); avisa(); return r }
  addEventListener("storage", e => { if (e.key === CHAVE || e.key === null) avisa() });

  /* ---------- horário ---------- */
  const emHoras = t => { const p = String(t).split(":"); return +p[0] + (+p[1] || 0) / 60 };
  const regraDia = (loja, t) => loja.horario.find(h => h.on && h.dias.includes(new Date(t).getDay()));
  function aberta(loja, t = Date.now()) {
    if (loja.modo !== "auto") return loja.modo === "aberta";
    const r = regraDia(loja, t), d = new Date(t), h = d.getHours() + d.getMinutes() / 60;
    return !!r && h >= emHoras(r.abre) && h < emHoras(r.fecha);
  }
  /* só oferece dia e faixa em que a loja abre e que ainda dão tempo */
  function agenda(loja) {
    const agora = Date.now(), base = new Date(agora), saida = [];
    for (let i = 0; i < 7 && saida.length < 5; i++) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i, 12), r = regraDia(loja, d); if (!r) continue;
      const fs = Object.keys(FAIXAS).filter(k => { const f = FAIXAS[k]; return f.ini >= emHoras(r.abre) && f.fim <= emHoras(r.fecha) && (i > 0 || base.getHours() < f.fim - 1) });
      if (fs.length) saida.push({ dia: chaveDia(d), faixas: fs });
    }
    return saida;
  }

  /* ---------- o que cada app enxerga ---------- */
  const copia = o => JSON.parse(JSON.stringify(o));
  const nomeEnt = (b, id) => { const e = b.entregadores.find(x => x.id === id); return e ? e.nome : "" };
  function publico() { const b = ler(); return copia({ loja: b.loja, aberta: aberta(b.loja), agenda: agenda(b.loja), produtos: b.produtos }) }
  function doCliente(id) {   // só os pedidos deste cliente; do entregador, só o primeiro nome
    const b = ler(); return copia(b.pedidos.filter(p => p.cliente === id).map(p => { const { cliente, tent, ...r } = p; return Object.assign(r, { entNome: nomeEnt(b, p.ent).split(" ")[0], codigo: b.seguro && (p.st === "rota" || p.st === "separado" || p.st === "novo") ? p.codigo : "" }) }));
  }
  function doEntregador(id) {   // nunca recebe o código; depois de entregue, some telefone e endereço
    const b = ler(), hoje = inicioDia(Date.now());
    return copia({ eu: b.entregadores.find(e => e.id === id) || null, loja: { nome: b.loja.nome, coord: b.loja.coord }, pedeCodigo: b.seguro,
      livres: b.pedidos.filter(p => p.st === "novo" && p.quando.tipo === "agora").map(p => ({ id: p.id, num: p.num, bairro: p.end.bairro, itens: p.itens, total: p.total, criado: p.criado, ocorr: p.ocorr })),
      meus: b.pedidos.filter(p => p.ent === id && (p.st === "separado" || p.st === "rota")).map(p => { const { cliente, codigo, ...r } = p; return r }),
      feitos: b.pedidos.filter(p => p.ent === id && p.st === "entregue" && p.fim >= hoje).map(p => ({ id: p.id, num: p.num, nome: p.nome.split(" ")[0], bairro: p.end.bairro, itens: p.itens, total: p.total, pag: p.pag, fim: p.fim, nota: p.nota && p.nota.n, semCodigo: p.semCodigo })) });
  }
  function doPainel() {
    const b = ler(); return copia({ loja: b.loja, aberta: aberta(b.loja), produtos: b.produtos, entregadores: b.entregadores, pedeCodigo: b.seguro, pedidos: b.pedidos.map(p => { const { codigo, cliente, ...r } = p; return Object.assign(r, { entNome: nomeEnt(b, p.ent) }) }) });
  }

  /* ---------- pedido ---------- */
  const acha = (b, id) => b.pedidos.find(p => p.id === id) || erro("SUMIU");
  function endereco(e) {
    const r = { rotulo: limpa(e && e.rotulo, 20) || "Casa", rua: limpa(e && e.rua, 80), num: limpa(e && e.num, 12), bairro: limpa(e && e.bairro, 40), ref: limpa(e && e.ref, 120) };
    if (!r.rua || !r.num || !r.bairro) erro("ENDERECO"); return r;
  }
  function criar(d) {
    return muda(b => {
      if (!/^[0-9a-f-]{36}$/i.test(d.cliente || "")) erro("DADOS");
      if (b.pedidos.filter(p => p.cliente === d.cliente && !["entregue", "cancelado"].includes(p.st)).length >= MAX_ABERTOS) erro("MUITOS");
      const nome = limpa(d.nome, 60), zap = soNum(d.zap); if (nome.length < 2) erro("NOME"); if (zap.length < 10) erro("ZAP");
      const end = endereco(d.end);
      if (!Array.isArray(d.itens) || !d.itens.length || d.itens.length > 20) erro("VAZIO");
      const itens = d.itens.map(l => {   // o preço vem sempre do catálogo, nunca da tela do cliente
        const p = b.produtos.find(x => x.id === l.pid); if (!p) erro("SUMIU"); if (!p.on) erro("ESGOTOU:" + p.nome);
        const qtd = Number(l.qtd); if (!Number.isInteger(qtd) || qtd < 1 || qtd > MAX_QTD) erro("QTD");
        const modo = p.vasilhame ? (l.modo === "novo" ? "novo" : "troca") : "fardo";
        return { pid: p.id, nome: p.nome, cat: p.cat, modo, qtd, preco: modo === "novo" ? p.completo : p.preco };
      });
      const sub = reais(itens.reduce((a, i) => a + i.qtd * i.preco, 0)), taxa = reais(b.loja.taxa), total = reais(sub + taxa);
      if (reais(d.total) !== total) erro("PRECO");
      let quando = { tipo: "agora" };
      if (d.quando && d.quando.tipo === "agendado") { const o = agenda(b.loja).find(x => x.dia === d.quando.dia); if (!o || !o.faixas.includes(d.quando.faixa)) erro("AGENDA"); quando = { tipo: "agendado", dia: o.dia, faixa: d.quando.faixa } }
      else if (!aberta(b.loja)) erro("FECHADO");
      if (!d.pag || !Object.hasOwn(PAGAMENTOS, d.pag.tipo)) erro("PAGAMENTO");
      let troco = 0; if (d.pag.tipo === "dinheiro" && d.pag.troco) { troco = reais(d.pag.troco); if (!(troco >= total) || troco > total + 1000) erro("TROCO") }
      const p = { id: uuid(), num: b.seq++, cliente: d.cliente, nome, zap, end, itens, sub, taxa, total, quando, pag: { tipo: d.pag.tipo, troco }, st: "novo", ent: null, codigo: sorteiaCodigo(), tent: 0, criado: Date.now(), saiu: 0, fim: 0, nota: null, semCodigo: "", ocorr: "" };
      b.pedidos.unshift(p); return { id: p.id, num: p.num, codigo: b.seguro ? p.codigo : "" };
    });
  }
  function cancelarCliente(cliente, id) { return muda(b => { const p = acha(b, id); if (p.cliente !== cliente) erro("SUMIU"); if (p.st !== "novo" && p.st !== "separado") erro("TARDE"); p.st = "cancelado"; p.fim = Date.now(); p.ocorr = "Cancelado pelo cliente" }) }
  function avaliar(cliente, id, n, tags, txt) { return muda(b => { const p = acha(b, id); if (p.cliente !== cliente || p.st !== "entregue" || p.nota) erro("MUDOU"); n = Number(n); if (!Number.isInteger(n) || n < 1 || n > 5) erro("DADOS"); p.nota = { n, tags: (tags || []).slice(0, 4).map(t => limpa(t, 30)), txt: limpa(txt, 200) } }) }

  /* ---------- entregador: só mexe no que é dele e na ordem certa ---------- */
  function meu(b, id, ent, st) { const p = acha(b, id); if (p.ent !== ent || p.st !== st) erro("MUDOU"); return p }
  function pegar(ent, id) { return muda(b => { const p = acha(b, id); if (!b.entregadores.some(e => e.id === ent)) erro("DADOS"); if (p.st !== "novo") erro("JA_PEGO"); p.st = "separado"; p.ent = ent; p.ocorr = "" }) }
  function sair(ent, id) { return muda(b => { const p = meu(b, id, ent, "separado"); p.st = "rota"; p.saiu = Date.now() }) }
  function entregar(ent, id, codigo, motivo) {
    const r = muda(b => {
      const p = meu(b, id, ent, "rota"), m = limpa(motivo, 60);
      if (b.seguro && !m) { if (p.tent >= MAX_TENTATIVAS) return "TRAVOU"; if (String(codigo) !== p.codigo) { p.tent++; return p.tent >= MAX_TENTATIVAS ? "TRAVOU" : "CODIGO" } }
      p.st = "entregue"; p.fim = Date.now(); p.semCodigo = b.seguro ? m : ""; return "";
    });
    if (r) erro(r);
  }
  function naoEntregou(ent, id, motivo) { return muda(b => { const p = meu(b, id, ent, "rota"); p.st = "novo"; p.ent = null; p.saiu = 0; p.ocorr = "Voltou: " + (limpa(motivo, 60) || "sem motivo") }) }

  /* ---------- painel ---------- */
  function mandar(id, ent) { return muda(b => { const p = acha(b, id); if (!["novo", "separado"].includes(p.st)) erro("MUDOU"); if (!b.entregadores.some(e => e.id === ent)) erro("DADOS"); p.st = "separado"; p.ent = ent; p.ocorr = "" }) }
  function concluir(id) { return muda(b => { const p = acha(b, id); if (p.st !== "rota") erro("MUDOU"); p.st = "entregue"; p.fim = Date.now(); p.semCodigo = "Baixa pelo painel" }) }
  function cancelar(id) { return muda(b => { const p = acha(b, id); if (["entregue", "cancelado"].includes(p.st)) erro("MUDOU"); p.st = "cancelado"; p.fim = Date.now(); p.ocorr = "Cancelado pela distribuidora" }) }
  function produto(id, d) { return muda(b => { const p = b.produtos.find(x => x.id === id) || erro("SUMIU"); const v = n => { n = reais(n); if (!(n > 0) || n > 99999) erro("VALOR"); return n };
    const a = "preco" in d ? v(d.preco) : p.preco, c = "completo" in d && p.vasilhame ? v(d.completo) : p.completo; if (p.vasilhame && c < a) erro("MENOR"); p.preco = a; p.completo = c; if ("on" in d) p.on = !!d.on }) }
  function ajustes(d) { return muda(b => { const l = b.loja;
    if ("modo" in d) { if (!["auto", "aberta", "fechada"].includes(d.modo)) erro("DADOS"); l.modo = d.modo }
    if ("prazo" in d) { const n = parseInt(d.prazo, 10); if (!(n >= 10 && n <= 180)) erro("PRAZO"); l.prazo = n }
    if ("taxa" in d) { const n = reais(d.taxa); if (!(n >= 0 && n <= 200)) erro("VALOR"); l.taxa = n }
    if ("horario" in d) d.horario.forEach((h, i) => { const r = l.horario[i]; if (!r) return; if (!/^\d\d:\d\d$/.test(h.abre) || !/^\d\d:\d\d$/.test(h.fecha) || h.abre >= h.fecha) erro("HORARIO"); r.on = !!h.on; r.abre = h.abre; r.fecha = h.fecha });
    if ("seguro" in d) b.seguro = !!d.seguro }) }
  function recomecar() { try { Object.keys(localStorage).filter(k => k.startsWith("gasagua:v2:")).forEach(k => localStorage.removeItem(k)) } catch (e) {} memoria = null; gravar(exemplo()); avisa() }

  return { FAIXAS, PAGAMENTOS, BAIRROS, MAX_QTD, lugar, uuid, soNum, limpa, reais, inicioDia, ouvir: f => ouvintes.add(f), publico, doCliente, doEntregador, doPainel, listaEntregadores: () => copia(ler().entregadores),
    endereco, criar, cancelarCliente, avaliar, pegar, sair, entregar, naoEntregou, mandar, concluir, cancelar, produto, ajustes, recomecar };
})();
