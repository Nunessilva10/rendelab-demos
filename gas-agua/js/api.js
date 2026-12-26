/* Gás & Água do Bairro · regras e dados.
 * ESTE ARQUIVO FAZ O PAPEL DO SERVIDOR. Na versão de verdade cada função daqui vira uma função do banco
 * (Supabase), porque regra que roda no navegador pode ser burlada por quem sabe mexer nele.
 * As telas nunca gravam direto: pedem para a api, e cada app recebe só o que precisa ver. */
const api = (function () {
  /* a chave leva a versão dos dados: assim uma aba antiga aberta não apaga os dados da nova. Ao mudar o "v" do exemplo, mude aqui também */
  const CHAVE = "gasagua:v2:banco7", ouvintes = new Set();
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
  const lugar = e => e.coord || BAIRROS[e.bairro] || BAIRROS["Janga"];
  const LOCAIS = ["Casa", "Apartamento", "Condomínio", "Comércio"];

  /* ---------- dados de exemplo ---------- */
  function exemplo() {
    const agora = Date.now(), hoje = inicioDia(agora), h = m => Math.max(hoje + MIN, agora - m * MIN);
    const it = (pid, nome, cat, modo, qtd, preco) => ({ pid, nome, cat, modo, qtd, preco });
    const feito = (num, nome, zap, end, itens, pag, ent, criado, nota) => { const total = itens.reduce((a, i) => a + i.qtd * i.preco, 0); return { id: uuid(), num, cliente: "exemplo-" + num, nome, zap, end, itens, sub: total, taxa: 0, total, quando: { tipo: "agora" }, pag, st: "entregue", ent, codigo: "0000", tent: 0, criado, saiu: criado + 9 * MIN, fim: criado + 27 * MIN, nota, semCodigo: "", ocorr: "", cupom: "", desc: 0, selosUsados: 0 } };
    /* histórico inventado, só para o Caixa ter o que mostrar em 7 e 30 dias */
    const P13 = q => it("p13", "Botijão P13", "gas", "troca", q, 108), GAL = q => it("agua20", "Galão 20 litros", "agua", "troca", q, 12), P45 = q => it("p45", "Cilindro P45", "gas", "troca", q, 420), FAR = q => it("fardo500", "Fardo 12 x 500 ml", "agua", "fardo", q, 18);
    const antigos = [[1, 18, "Dona Célia", "Janga", [P13(1), GAL(2)], "pix", "e1", 5, "Chegou antes do prazo."], [1, 11, "Padaria do Zé", "Centro", [P45(1)], "cartao", "e3", 5, ""], [2, 16, "Marina", "Nobre", [GAL(4)], "dinheiro", "e2", 4, ""], [4, 19, "Carla", "Janga", [P13(1), FAR(2)], "pix", "e2", 3, "Demorou um pouco."], [6, 10, "Dona Lúcia", "Pau Amarelo", [GAL(3)], "pix", "e1", 5, ""], [9, 15, "Restaurante da Orla", "Janga", [P45(2), GAL(5)], "pix", "e3", 5, ""], [18, 17, "Seu Antônio", "Janga", [P13(1)], "pix", "e1", 0, ""], [25, 8, "Dona Célia", "Janga", [P13(1), GAL(1)], "dinheiro", "e1", 5, ""], [28, 12, "Josué", "Maranguape I", [P13(1)], "cartao", "e2", 4, ""], [29, 9, "Seu Biu", "Pau Amarelo", [P13(1)], "dinheiro", "e1", 0, ""]]
      .map(([d, hh, nome, bairro, itens, tipo, ent, n, txt], i) => feito(1041 - i, nome + " (exemplo)", "", { rotulo: "Casa", rua: "Rua de exemplo", num: String(10 + i), bairro, ref: "" }, itens, { tipo, troco: 0 }, ent, new Date(new Date(hoje).getFullYear(), new Date(hoje).getMonth(), new Date(hoje).getDate() - d, hh).getTime(), n ? { n, tags: [], txt } : null)).map(p => Object.assign(p, { cliente: { "Dona Célia (exemplo)": "exemplo-a", "Josué (exemplo)": "exemplo-b", "Carla (exemplo)": "exemplo-c", "Seu Biu (exemplo)": "exemplo-d" }[p.nome] || p.cliente }));
    return {
      v: 7, seq: 1044, seguro: true,
      /* v4: cadastro, promoções, cartão de selos e lembrete */
      codigos: {}, avisos: [], envios: [], trava: {}, indica: { on: true, valor: 5 }, fidel: { on: true, meta: 6, premio: 20 },
      promos: [
        { id: "pr1", cod: "BEMVINDO", titulo: "R$ 10 no primeiro pedido", tipo: "valor", valor: 10, min: 60, cat: "", so1: true, ate: chaveDia(hoje + 60 * DIA), on: true },
        { id: "pr2", cod: "AGUA15", titulo: "15% de desconto na água", tipo: "pct", valor: 15, min: 24, cat: "agua", so1: false, ate: chaveDia(hoje + 20 * DIA), on: true },
        { id: "pr3", cod: "GAS5", titulo: "R$ 5 a menos no gás", tipo: "valor", valor: 5, min: 100, cat: "gas", so1: false, ate: chaveDia(hoje + 10 * DIA), on: true }
      ],
      clientes: {
        "exemplo-a": { nome: "Dona Célia (exemplo)", zap: "", email: "", promo: true, desde: hoje - 40 * DIA, lemb: null },
        "exemplo-b": { nome: "Josué (exemplo)", zap: "", email: "", promo: false, desde: hoje - 60 * DIA, lemb: { dias: 30, base: hoje - 60 * DIA } },
        "exemplo-d": { nome: "Seu Biu (exemplo)", zap: "", email: "", promo: true, desde: hoje - 60 * DIA, lemb: { dias: 30, base: hoje - 60 * DIA } },
        "exemplo-c": { nome: "Carla (exemplo)", zap: "", email: "", promo: true, desde: hoje - 12 * DIA, lemb: null }
      },
      loja: { nome: "Gás & Água do Bairro", cidade: "Paulista, PE", endereco: "Janga, Paulista, PE", whats: "", modo: "aberta", prazo: 35, taxa: 0, pagam: { pix: true, dinheiro: true, cartao: true }, coord: [-7.9412, -34.8435],
        horario: [{ nome: "Segunda a sexta", dias: [1, 2, 3, 4, 5], on: true, abre: "07:00", fecha: "20:00" }, { nome: "Sábado", dias: [6], on: true, abre: "07:00", fecha: "19:00" }, { nome: "Domingo", dias: [0], on: true, abre: "08:00", fecha: "14:00" }] },
      produtos: [
        { id: "p13", cat: "gas", nome: "Botijão P13", obs: "Gás de cozinha, 13 kg", img: "img/p13.jpg", vasilhame: "botijão", preco: 108, completo: 338, on: true },
        { id: "agua20", cat: "agua", nome: "Galão 20 litros", obs: "Água mineral com lacre", img: "img/agua-20l.jpg", vasilhame: "galão", preco: 12, completo: 34, on: true },
        { id: "p45", cat: "gas", nome: "Cilindro P45", obs: "Comércio e condomínio, 45 kg", img: "img/p45.jpg", vasilhame: "cilindro", preco: 420, completo: 1150, on: true },
        { id: "fardo500", cat: "agua", nome: "Fardo 12 x 500 ml", obs: "Garrafinhas sem gás", img: "img/fardo-agua.jpg", vasilhame: "", preco: 18, completo: 0, on: true }
      ],
      entregadores: [["e1", "Carlos Eduardo", "Moto"], ["e2", "Rafael Silva", "Moto"], ["e3", "João Vitor", "Triciclo de carga"]].map(([id, nome, veiculo]) => ({ id, nome, veiculo, zap: "", pin: "1234", vs: 1, on: true })),
      pedidos: [
        feito(1043, "Dona Lúcia (exemplo)", "", { rotulo: "Casa", rua: "Rua das Acácias", num: "88", bairro: "Pau Amarelo", ref: "" }, [it("agua20", "Galão 20 litros", "agua", "troca", 3, 12)], { tipo: "dinheiro", troco: 50 }, "e1", h(70), { n: 5, tags: ["Chegou rápido"], txt: "" }),
        feito(1042, "Seu Antônio (exemplo)", "", { rotulo: "Casa", rua: "Rua do Coqueiral", num: "12", bairro: "Janga", ref: "" }, [it("p13", "Botijão P13", "gas", "troca", 1, 108)], { tipo: "pix", troco: 0 }, "e1", h(130), { n: 4, tags: ["Entregador educado"], txt: "" })
      ].concat(antigos)
    };
  }

  /* ---------- guarda ---------- */
  const bom = b => b && b.v === 7 && Array.isArray(b.avisos) && b.clientes && Array.isArray(b.promos) && b.loja && Array.isArray(b.loja.horario) && Array.isArray(b.produtos) && Array.isArray(b.pedidos) && Array.isArray(b.entregadores);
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

  /* ---------- avisos: cada mudança gera um para quem precisa saber ----------
   * Na versão de verdade o servidor manda estes mesmos avisos por push, e eles chegam com o app fechado. */
  function manda(b, para, tipo, tit, txt) { if (!para || para === "loja") return; b.avisos.unshift({ id: uuid(), para, tipo, tit, txt, em: Math.max(Date.now(), b.avisos.length ? b.avisos[0].em + 1 : 0) }); b.avisos.length = Math.min(b.avisos.length, 200) }
  const avisos = para => copia(ler().avisos.filter(a => a.para === para).slice(0, 30));
  const primeiro = (b, id) => nomeEnt(b, id).split(" ")[0], oQue = p => p.itens.map(i => i.qtd + "x " + i.nome).join(", ");
  function passou(b, p, novo, antigo) {   // pedido foi para um entregador
    if (antigo && antigo !== novo) manda(b, "ent:" + antigo, "tirou", "Pedido " + p.num + " saiu da sua fila", "A loja passou para outro entregador.");
    if (antigo !== novo) { manda(b, "ent:" + novo, "entrega", "Entrega nova: pedido " + p.num, p.end.bairro + ". " + oQue(p)); manda(b, p.cliente, "separado", primeiro(b, novo) + " vai levar seu pedido", "Pedido " + p.num + " já está separado.") }
  }
  function chegou(b, p) {
    manda(b, p.cliente, "entregue", "Pedido " + p.num + " entregue", "Conte como foi a entrega.");
    const c = b.clientes[p.cliente], q = c && c.indPor; if (q && b.indica.on && b.clientes[q] && b.pedidos.filter(x => x.cliente === p.cliente && x.st === "entregue").length === 1) manda(b, q, "premio", "Sua indicação deu certo!", "Você ganhou R$ " + b.indica.valor + " de desconto para usar.");
  }
  /* o entregador toca em "Estou chegando", ou o app percebe pela posição */
  function chegando(quem, id) { return muda(b => { const p = acha(b, id); if (p.st !== "rota" || (p.ent !== quem && p.cliente !== quem)) erro("MUDOU"); if (p.perto) return; p.perto = true; manda(b, p.cliente, "perto", primeiro(b, p.ent) + " está chegando!", b.seguro && !p.tel ? "Separe o vasilhame vazio e o código da entrega." : "Separe o vasilhame vazio.") }) }

  /* ---------- o que cada app enxerga ---------- */
  const copia = o => JSON.parse(JSON.stringify(o));
  const nomeEnt = (b, id) => { const e = b.entregadores.find(x => x.id === id); return e ? e.nome : "" };
  function publico() { const b = ler(); return copia({ loja: b.loja, aberta: aberta(b.loja), agenda: agenda(b.loja), produtos: b.produtos }) }
  function doCliente(id) {   // só os pedidos deste cliente; do entregador, só o primeiro nome
    const b = ler(); return copia(b.pedidos.filter(p => p.cliente === id).map(p => { const { cliente, tent, ...r } = p; return Object.assign(r, { entNome: nomeEnt(b, p.ent).split(" ")[0], codigo: b.seguro && (p.st === "rota" || p.st === "separado" || p.st === "novo") ? p.codigo : "" }) }));
  }
  const semPin = e => { if (!e) return e; const { pin, ...r } = e; return r };
  function doEntregador(id) {   // nunca recebe o código; depois de entregue, some telefone e endereço
    const b = ler(), hoje = inicioDia(Date.now());
    return copia({ eu: semPin(b.entregadores.find(e => e.id === id && e.on)) || null, loja: { nome: b.loja.nome, coord: b.loja.coord }, pedeCodigo: b.seguro,
      livres: b.pedidos.filter(p => p.st === "novo" && p.quando.tipo === "agora").map(p => ({ id: p.id, num: p.num, bairro: p.end.bairro, itens: p.itens, total: p.total, criado: p.criado, ocorr: p.ocorr })),
      meus: b.pedidos.filter(p => p.ent === id && (p.st === "separado" || p.st === "rota")).map(p => { const { cliente, codigo, ...r } = p; return r }),
      feitos: b.pedidos.filter(p => p.ent === id && p.st === "entregue" && p.fim >= hoje).map(p => ({ id: p.id, num: p.num, nome: p.nome.split(" ")[0], bairro: p.end.bairro, itens: p.itens, total: p.total, pag: p.pag, fim: p.fim, nota: p.nota && p.nota.n, semCodigo: p.semCodigo })) });
  }
  function doPainel() {
    const b = ler(); return copia({ loja: b.loja, aberta: aberta(b.loja), produtos: b.produtos, entregadores: b.entregadores.filter(e => e.on || b.pedidos.some(p => p.ent === e.id && p.fim >= inicioDia(Date.now()))).map(semPin), indica: Object.assign({ feitas: Object.values(b.clientes).filter(c => c.indPor).length }, b.indica), enviosHoje: enviosHoje(b), pedeCodigo: b.seguro, fidel: b.fidel, hoje: chaveDia(Date.now()),
      promos: b.promos.map(p => { const u = b.pedidos.filter(x => x.cupom === p.cod && vale(x)); return Object.assign({ usos: u.length, deu: reais(u.reduce((a, x) => a + x.desc, 0)) }, p) }),
      base: Object.keys(b.clientes).map(k => { const c = b.clientes[k], l = b.pedidos.filter(p => p.cliente === k && vale(p)); return { id: k, nome: c.nome, zap: c.zap, email: c.email, promo: c.promo, tel: !!c.tel, desde: c.desde, pedidos: l.length, gasto: reais(l.filter(p => p.st === "entregue").reduce((a, p) => a + p.total, 0)), ultimo: l.reduce((m, p) => Math.max(m, p.criado), 0), end: l.length ? l[0].end : null, selos: selos(b, k) } }).sort((x, y) => (y.ultimo || y.desde) - (x.ultimo || x.desde)),
      lembretes: Object.keys(b.clientes).map(k => ({ id: k, nome: b.clientes[k].nome, zap: b.clientes[k].zap, faltam: faltam(b, k) })).filter(x => x.faltam !== null && x.faltam <= 7 && !b.pedidos.some(p => p.cliente === x.id && !["entregue", "cancelado"].includes(p.st))).sort((x, y) => x.faltam - y.faltam),
      pedidos: b.pedidos.map(p => { const { codigo, cliente, ...r } = p; return Object.assign(r, { entNome: nomeEnt(b, p.ent) }) }) });
  }

  /* ---------- cadastro por código (sem senha e sem CPF) ----------
   * Na versão de verdade o código é sorteado, guardado e enviado pelo servidor. Aqui ele volta para a tela só para demonstrar. */
  const VALE = 10 * MIN, CANAIS = { whatsapp: "WhatsApp", sms: "SMS", email: "E-mail" };
  const emailBom = e => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
  function pedirCodigo(cli, d) {
    return muda(b => {
      const nome = limpa(d.nome, 60), zap = soNum(d.zap), email = limpa(d.email, 80).toLowerCase(), canal = Object.hasOwn(CANAIS, d.canal) ? d.canal : erro("DADOS");
      if (nome.length < 2) erro("NOME"); if (zap.length < 10) erro("ZAP"); if (canal === "sms" && zap.length < 11) erro("CELULAR"); if ((canal === "email" || email) && !emailBom(email)) erro("EMAIL");
      const cod = String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000);
      b.codigos[cli] = { cod, nome, zap, email, canal, vence: Date.now() + VALE, tent: 0 }; return cod;
    });
  }
  function confirmarCodigo(cli, cod) {
    const r = muda(b => {
      const c = b.codigos[cli]; if (!c || c.vence < Date.now()) return { erro: "VENCEU" }; if (c.tent >= MAX_TENTATIVAS) return { erro: "MUITASCOD" };
      if (soNum(cod) !== c.cod) { c.tent++; return { erro: c.tent >= MAX_TENTATIVAS ? "MUITASCOD" : "CODCAD" } }
      delete b.codigos[cli];
      /* por e-mail só o e-mail foi confirmado, então não dá para assumir a conta de outro aparelho pelo telefone */
      const achou = c.canal === "email" ? Object.keys(b.clientes).find(k => b.clientes[k].email === c.email && b.clientes[k].zap === c.zap) : Object.keys(b.clientes).find(k => b.clientes[k].zap === c.zap);
      const id = Object.hasOwn(b.clientes, cli) ? cli : achou || cli, novo = !Object.hasOwn(b.clientes, id) || !!b.clientes[id].tel, v = b.clientes[id] || { email: "", promo: false, desde: Date.now(), lemb: null };
      if (!v.cod) do v.cod = (c.nome.normalize("NFD").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 6) || "AMIGO") + sorteiaCodigo(); while (Object.values(b.clientes).some(x => x.cod === v.cod));
      b.clientes[id] = Object.assign(v, { nome: c.nome, zap: c.zap, email: c.email || v.email, tel: false });
      return { id, novo };
    });
    if (r.erro) erro(r.erro); return r;
  }
  const cadastrado = (b, cli) => Object.hasOwn(b.clientes, cli) ? b.clientes[cli] : erro("CADASTRO");
  function perfil(cli, d) { return muda(b => { const c = cadastrado(b, cli); if ("nome" in d) { const n = limpa(d.nome, 60); if (n.length < 2) erro("NOME"); c.nome = n } if ("email" in d) { const e = limpa(d.email, 80).toLowerCase(); if (e && !emailBom(e)) erro("EMAIL"); c.email = e } if (d.ind) { const k = Object.keys(b.clientes).find(x => b.clientes[x].cod === String(d.ind).trim().toUpperCase()); if (!k || k === cli || c.indPor) erro("CODIND"); if (b.pedidos.some(p => p.cliente === cli && vale(p))) erro("INDTARDE"); c.indPor = k } if ("promo" in d) c.promo = !!d.promo }) }
  function lembrete(cli, dias, base) { return muda(b => { const c = cadastrado(b, cli); dias = Number(dias); if (!dias) { c.lemb = null; return } base = Number(base); if (!Number.isInteger(dias) || dias < 7 || dias > 180 || !(base > 0 && base <= Date.now())) erro("DADOS"); c.lemb = { dias, base } }) }
  function apagarConta(cli) { return muda(b => { if (b.pedidos.some(p => p.cliente === cli && !["entregue", "cancelado"].includes(p.st))) erro("ABERTO"); delete b.clientes[cli]; delete b.codigos[cli] }) }

  /* dias que faltam para o gás acabar: conta da última entrega de gás ou da data que o cliente informou */
  function faltam(b, cli) {
    const c = b.clientes[cli]; if (!c || !c.lemb) return null;
    const ult = b.pedidos.filter(p => p.cliente === cli && p.st === "entregue" && p.itens.some(i => i.cat === "gas")).reduce((m, p) => Math.max(m, p.fim), c.lemb.base);
    return Math.round((inicioDia(ult + c.lemb.dias * DIA) - inicioDia(Date.now())) / DIA);
  }

  /* ---------- cupons e selos: o desconto é sempre calculado aqui, nunca na tela ---------- */
  const SELOS = "SELOS", vale = p => p.st !== "cancelado";
  function selos(b, cli) { const l = b.pedidos.filter(p => p.cliente === cli); return Math.max(0, l.filter(p => p.st === "entregue").reduce((a, p) => a + p.itens.reduce((q, i) => q + (i.cat === "gas" ? i.qtd : 0), 0), 0) - l.filter(vale).reduce((a, p) => a + (p.selosUsados || 0), 0)) }
  /* indicação: quem indica ganha um prêmio quando o primeiro pedido do amigo é entregue */
  const amigos = (b, cli) => Object.keys(b.clientes).filter(k => b.clientes[k].indPor === cli && b.pedidos.some(p => p.cliente === k && p.st === "entregue")).length;
  const premios = (b, cli) => Math.max(0, amigos(b, cli) - b.pedidos.filter(p => p.cliente === cli && vale(p) && p.cupom === "INDICOU").length);
  const indicado = (b, cli) => b.indica.on && !!(b.clientes[cli] && b.clientes[cli].indPor) && !b.pedidos.some(p => p.cliente === cli && vale(p));
  const RESERVADOS = ["SELOS", "INDICOU", "INDICADO"];
  function desconto(b, cli, itens, cod) {
    const soma = cat => reais(itens.filter(i => !cat || i.cat === cat).reduce((a, i) => a + i.qtd * i.preco, 0));
    if (cod === SELOS) { if (!b.fidel.on || selos(b, cli) < b.fidel.meta) erro("SEMSELO"); const g = soma("gas"); if (!g) erro("SOGAS"); return Math.min(b.fidel.premio, g) }
    if (cod === "INDICOU") { if (!b.indica.on || !premios(b, cli)) erro("SEMINDICA"); return Math.min(b.indica.valor, soma("")) }
    if (cod === "INDICADO") { if (!indicado(b, cli)) erro("SO1"); return Math.min(b.indica.valor, soma("")) }
    const p = b.promos.find(x => x.cod === cod && x.on); if (!p) erro("CUPOM"); if (p.ate < chaveDia(Date.now())) erro("CUPOMFIM");
    const l = b.pedidos.filter(x => x.cliente === cli && vale(x)); if (l.some(x => x.cupom === cod)) erro("USADO"); if (p.so1 && l.length) erro("SO1");
    const base = soma(p.cat); if (!base) erro(p.cat === "gas" ? "SOGAS" : p.cat === "agua" ? "SOAGUA" : "SOOUTROS"); if (base < p.min) erro("MIN:" + reais(p.min - base) + ":" + p.cat);
    return reais(Math.min(base, p.tipo === "pct" ? base * p.valor / 100 : p.valor));
  }
  function simular(cli, sacola, cod) {
    if (!cod) return { desc: 0, erro: "" }; const b = ler();
    const itens = sacola.map(l => { const p = b.produtos.find(x => x.id === l.pid); return p && { cat: p.cat, qtd: l.qtd, preco: l.modo === "novo" && p.vasilhame ? p.completo : p.preco } }).filter(Boolean);
    try { return { desc: desconto(b, cli, itens, limpa(cod, 15).toUpperCase()), erro: "" } } catch (e) { return { desc: 0, erro: e.message } }
  }
  /* tudo que é deste cliente: dados, selos, cupons que ainda servem e lembrete */
  function conta(cli) {
    const b = ler(), c = Object.hasOwn(b.clientes, cli) ? b.clientes[cli] : null, l = b.pedidos.filter(p => p.cliente === cli && vale(p)), hoje = chaveDia(Date.now());
    return copia({ dados: c, faltam: faltam(b, cli), selos: selos(b, cli), fidel: b.fidel, ind: { on: b.indica.on, valor: b.indica.valor, cod: c ? c.cod || "" : "", amigos: c ? amigos(b, cli) : 0, premios: c ? premios(b, cli) : 0, indicado: indicado(b, cli) }, ends: b.pedidos.filter(p => p.cliente === cli).map(p => p.end),
      cupons: b.promos.filter(p => p.on && p.ate >= hoje && !(p.so1 && l.length && !l.some(x => x.cupom === p.cod))).map(p => Object.assign({ usado: l.some(x => x.cupom === p.cod) }, p)) });
  }

  /* ---------- pedido ---------- */
  const acha = (b, id) => b.pedidos.find(p => p.id === id) || erro("SUMIU");
  function endereco(e) {
    const r = { rotulo: limpa(e && e.rotulo, 20) || "Casa", rua: limpa(e && e.rua, 80), num: limpa(e && e.num, 12), bairro: limpa(e && e.bairro, 40), ref: limpa(e && e.ref, 120), local: LOCAIS.includes(e && e.local) ? e.local : "Casa", compl: limpa(e && e.compl, 60), coord: null };
    const c = e && e.coord; if (Array.isArray(c) && c.length === 2 && c.every(Number.isFinite) && Math.abs(c[0]) <= 90 && Math.abs(c[1]) <= 180) r.coord = [c[0], c[1]];
    if (!r.rua || !r.num || !r.bairro) erro("ENDERECO"); if (["Apartamento", "Condomínio"].includes(r.local) && !r.compl) erro("COMPL"); return r;
  }
  function criar(d) {
    return muda(b => {
      if (!/^[0-9a-f-]{36}$/i.test(d.cliente || "")) erro("DADOS");
      if (b.pedidos.filter(p => p.cliente === d.cliente && !["entregue", "cancelado"].includes(p.st)).length >= MAX_ABERTOS) erro("MUITOS");
      const quem = Object.hasOwn(b.clientes, d.cliente) ? b.clientes[d.cliente] : erro("CADASTRO"), nome = quem.nome, zap = quem.zap;   // só pede quem confirmou o número
      const end = endereco(d.end);
      if (!Array.isArray(d.itens) || !d.itens.length || d.itens.length > 20) erro("VAZIO");
      const itens = d.itens.map(l => {   // o preço vem sempre do catálogo, nunca da tela do cliente
        const p = b.produtos.find(x => x.id === l.pid); if (!p) erro("SUMIU"); if (!p.on) erro("ESGOTOU:" + p.nome);
        const qtd = Number(l.qtd); if (!Number.isInteger(qtd) || qtd < 1 || qtd > MAX_QTD) erro("QTD");
        const modo = p.vasilhame ? (l.modo === "novo" ? "novo" : "troca") : "fardo";
        return { pid: p.id, nome: p.nome, cat: p.cat, modo, qtd, preco: modo === "novo" ? p.completo : p.preco };
      });
      const sub = reais(itens.reduce((a, i) => a + i.qtd * i.preco, 0)), taxa = reais(b.loja.taxa), cupom = limpa(d.cupom, 15).toUpperCase(), desc = cupom ? desconto(b, d.cliente, itens, cupom) : 0, total = reais(sub - desc + taxa);
      if (reais(d.total) !== total) erro("PRECO");
      let quando = { tipo: "agora" };
      if (d.quando && d.quando.tipo === "agendado") { const o = agenda(b.loja).find(x => x.dia === d.quando.dia); if (!o || !o.faixas.includes(d.quando.faixa)) erro("AGENDA"); quando = { tipo: "agendado", dia: o.dia, faixa: d.quando.faixa } }
      else if (!aberta(b.loja)) erro("FECHADO");
      if (!d.pag || !Object.hasOwn(PAGAMENTOS, d.pag.tipo)) erro("PAGAMENTO"); if (!b.loja.pagam[d.pag.tipo]) erro("METODO");
      let troco = 0; if (d.pag.tipo === "dinheiro" && d.pag.troco) { troco = reais(d.pag.troco); if (!(troco >= total) || troco > total + 1000) erro("TROCO") }
      const p = { id: uuid(), num: b.seq++, cliente: d.cliente, nome, zap, end, itens, sub, taxa, cupom, desc, selosUsados: cupom === SELOS ? b.fidel.meta : 0, total, quando, pag: { tipo: d.pag.tipo, troco }, st: "novo", ent: null, codigo: sorteiaCodigo(), tent: 0, criado: Date.now(), saiu: 0, fim: 0, nota: null, semCodigo: "", ocorr: "" };
      b.pedidos.unshift(p); return { id: p.id, num: p.num, codigo: b.seguro ? p.codigo : "" };
    });
  }
  function cancelarCliente(cliente, id) { return muda(b => { const p = acha(b, id); if (p.cliente !== cliente) erro("SUMIU"); if (p.st !== "novo" && p.st !== "separado") erro("TARDE"); p.st = "cancelado"; p.fim = Date.now(); p.ocorr = "Cancelado pelo cliente"; if (p.ent) manda(b, "ent:" + p.ent, "cancelado", "Pedido " + p.num + " cancelado", "O cliente cancelou. Não precisa levar.") }) }
  function avaliar(cliente, id, n, tags, txt) { return muda(b => { const p = acha(b, id); if (p.cliente !== cliente || p.st !== "entregue" || p.nota) erro("MUDOU"); n = Number(n); if (!Number.isInteger(n) || n < 1 || n > 5) erro("DADOS"); p.nota = { n, tags: (tags || []).slice(0, 4).map(t => limpa(t, 30)), txt: limpa(txt, 200) } }) }

  /* ---------- entregador: só mexe no que é dele e na ordem certa ---------- */
  function meu(b, id, ent, st) { const p = acha(b, id); if (p.ent !== ent || p.st !== st) erro("MUDOU"); return p }
  function pegar(ent, id) { return muda(b => { const p = acha(b, id); if (!b.entregadores.some(e => e.id === ent && e.on)) erro("DADOS"); if (p.st !== "novo") erro("JA_PEGO"); p.st = "separado"; p.ent = ent; p.ocorr = ""; manda(b, p.cliente, "separado", primeiro(b, ent) + " vai levar seu pedido", "Pedido " + p.num + " já está separado.") }) }
  function sair(ent, id) { return muda(b => { const p = meu(b, id, ent, "separado"); p.st = "rota"; p.saiu = Date.now(); p.perto = false; manda(b, p.cliente, "rota", "A moto saiu com seu pedido!", primeiro(b, ent) + " está a caminho. Acompanhe no mapa.") }) }
  function entregar(ent, id, codigo, motivo) {
    const r = muda(b => {
      const p = meu(b, id, ent, "rota"), m = limpa(motivo, 60);
      if (b.seguro && !m && !p.tel) { if (p.tent >= MAX_TENTATIVAS) return "TRAVOU"; if (String(codigo) !== p.codigo) { p.tent++; return p.tent >= MAX_TENTATIVAS ? "TRAVOU" : "CODIGO" } }
      p.st = "entregue"; p.fim = Date.now(); p.semCodigo = b.seguro ? m : ""; chegou(b, p); return "";
    });
    if (r) erro(r);
  }
  function naoEntregou(ent, id, motivo) { return muda(b => { const p = meu(b, id, ent, "rota"); p.st = "novo"; p.ent = null; p.saiu = 0; p.ocorr = "Voltou: " + (limpa(motivo, 60) || "sem motivo"); manda(b, p.cliente, "voltou", "Não conseguimos entregar o pedido " + p.num, "Ele voltou para a distribuidora, que vai falar com você.") }) }

  /* ---------- pedido feito pela loja: quem ligou ou chamou no WhatsApp (ideia da venda avulsa do Luau) ---------- */
  function pedidoLoja(d) {
    return muda(b => {
      const nome = limpa(d.nome, 60), zap = soNum(d.zap); if (nome.length < 2) erro("NOME"); if (zap && zap.length < 10) erro("ZAP");
      const end = endereco(d.end), itens = (d.itens || []).filter(l => l.qtd > 0).map(l => {
        const p = b.produtos.find(x => x.id === l.pid) || erro("SUMIU"), qtd = Number(l.qtd); if (!p.on) erro("ESGOTOU:" + p.nome); if (!Number.isInteger(qtd) || qtd > MAX_QTD) erro("QTD");
        const modo = p.vasilhame ? (l.modo === "novo" ? "novo" : "troca") : "fardo"; return { pid: p.id, nome: p.nome, cat: p.cat, modo, qtd, preco: modo === "novo" ? p.completo : p.preco };
      });
      if (!itens.length) erro("SEMITEM"); if (!Object.hasOwn(PAGAMENTOS, d.pag && d.pag.tipo)) erro("PAGAMENTO");
      const sub = reais(itens.reduce((a, i) => a + i.qtd * i.preco, 0)), taxa = reais(b.loja.taxa), total = reais(sub + taxa); let troco = 0;
      if (d.pag.tipo === "dinheiro" && d.pag.troco) { troco = reais(d.pag.troco); if (troco < total || troco > total + 1000) erro("TROCO") }
      /* com telefone, a pessoa entra na base; quando ela baixar o app com o mesmo número, acha o histórico e os selos */
      let cli = zap ? Object.keys(b.clientes).find(k => b.clientes[k].zap === zap) : ""; if (zap && !cli) { cli = uuid(); b.clientes[cli] = { nome, zap, email: "", promo: false, desde: Date.now(), lemb: null, tel: true } }
      const p = { id: uuid(), num: b.seq++, cliente: cli || "loja", tel: !cli || !!b.clientes[cli].tel, pelaLoja: true, nome, zap, end, itens, sub, taxa, cupom: "", desc: 0, selosUsados: 0, total, quando: { tipo: "agora" }, pag: { tipo: d.pag.tipo, troco }, st: "novo", ent: null, codigo: sorteiaCodigo(), tent: 0, criado: Date.now(), saiu: 0, fim: 0, nota: null, semCodigo: "", ocorr: "" };
      b.pedidos.unshift(p); return { id: p.id, num: p.num };
    });
  }
  function corrigir(id, d) { return muda(b => { const p = acha(b, id); if (["entregue", "cancelado"].includes(p.st)) erro("MUDOU"); const nome = limpa(d.nome, 60); if (nome.length < 2) erro("NOME"); const e = endereco(d.end); if (e.rua === p.end.rua && e.num === p.end.num && e.bairro === p.end.bairro) e.coord = p.end.coord || null; p.end = e; p.nome = nome; if (p.ent) manda(b, "ent:" + p.ent, "mudou", "Pedido " + p.num + " mudou", "Confira o endereço: " + e.rua + ", " + e.num + ", " + e.bairro) }) }
  function editarCliente(id, d) { return muda(b => { const c = cadastrado(b, id), nome = limpa(d.nome, 60); if (nome.length < 2) erro("NOME");
    if (c.tel && "zap" in d) { const z = soNum(d.zap); if (z.length < 10) erro("ZAP"); if (Object.keys(b.clientes).some(k => k !== id && b.clientes[k].zap === z)) erro("ZAPREPETE"); c.zap = z } c.nome = nome }) }

  /* ---------- painel ---------- */
  function mandar(id, ent) { return muda(b => { const p = acha(b, id); if (!["novo", "separado"].includes(p.st)) erro("MUDOU"); if (!b.entregadores.some(e => e.id === ent && e.on)) erro("DADOS"); const antigo = p.ent; p.st = "separado"; p.ent = ent; p.ocorr = ""; passou(b, p, ent, antigo) }) }
  function concluir(id) { return muda(b => { const p = acha(b, id); if (p.st !== "rota") erro("MUDOU"); p.st = "entregue"; p.fim = Date.now(); p.semCodigo = "Baixa pelo painel"; chegou(b, p) }) }
  function cancelar(id) { return muda(b => { const p = acha(b, id); if (["entregue", "cancelado"].includes(p.st)) erro("MUDOU"); p.st = "cancelado"; p.fim = Date.now(); p.ocorr = "Cancelado pela distribuidora"; manda(b, p.cliente, "cancelado", "Pedido " + p.num + " cancelado", "A distribuidora cancelou este pedido."); if (p.ent) manda(b, "ent:" + p.ent, "cancelado", "Pedido " + p.num + " cancelado", "A loja cancelou. Não precisa levar.") }) }
  /* veio do painel do Luau (25/12/2026): acertar o pagamento e reabrir um pedido finalizado por engano */
  function pagamento(id, tipo) { return muda(b => { const p = acha(b, id); if (p.st === "cancelado") erro("MUDOU"); if (!Object.hasOwn(PAGAMENTOS, tipo)) erro("PAGAMENTO"); if (p.pag.tipo !== tipo) p.pag = { tipo, troco: 0 } }) }
  function voltar(id) { return muda(b => { const p = acha(b, id); if (!["entregue", "cancelado"].includes(p.st) || p.fim < inicioDia(Date.now())) erro("MUDOU"); Object.assign(p, { st: "novo", ent: null, saiu: 0, fim: 0, tent: 0, nota: null, semCodigo: "", codigo: sorteiaCodigo(), ocorr: "Reaberto pela distribuidora" }) }) }
  function produto(id, d) { return muda(b => { const p = b.produtos.find(x => x.id === id) || erro("SUMIU"); const v = n => { n = reais(n); if (!(n > 0) || n > 99999) erro("VALOR"); return n };
    const a = "preco" in d ? v(d.preco) : p.preco, c = "completo" in d && p.vasilhame ? v(d.completo) : p.completo; if (p.vasilhame && c < a) erro("MENOR"); p.preco = a; p.completo = c; if ("on" in d) p.on = !!d.on }) }
  function ajustes(d) { return muda(b => { const l = b.loja;
    if ("modo" in d) { if (!["auto", "aberta", "fechada"].includes(d.modo)) erro("DADOS"); l.modo = d.modo }
    if ("prazo" in d) { const n = parseInt(d.prazo, 10); if (!(n >= 10 && n <= 180)) erro("PRAZO"); l.prazo = n }
    if ("taxa" in d) { const n = reais(d.taxa); if (!(n >= 0 && n <= 200)) erro("VALOR"); l.taxa = n }
    if ("horario" in d) d.horario.forEach((h, i) => { const r = l.horario[i]; if (!r) return; if (!/^\d\d:\d\d$/.test(h.abre) || !/^\d\d:\d\d$/.test(h.fecha) || h.abre >= h.fecha) erro("HORARIO"); r.on = !!h.on; r.abre = h.abre; r.fecha = h.fecha });
    if ("pagam" in d) { const n = Object.assign({}, l.pagam); Object.keys(PAGAMENTOS).forEach(k => { if (k in d.pagam) n[k] = !!d.pagam[k] }); if (!Object.values(n).some(Boolean)) erro("UMPAG"); l.pagam = n }
    if ("seguro" in d) b.seguro = !!d.seguro }) }
  function promo(d) {
    return muda(b => {
      const cod = String(d.cod || "").toUpperCase().trim(), titulo = limpa(d.titulo, 40), valor = reais(d.valor), min = reais(d.min || 0), tipo = d.tipo === "pct" ? "pct" : "valor", cat = ["gas", "agua", "outros"].includes(d.cat) ? d.cat : "";
      if (titulo.length < 3) erro("TITULO"); if (!/^[A-Z0-9]{3,15}$/.test(cod) || RESERVADOS.includes(cod)) erro("NOMECUPOM"); if (b.promos.some(p => p.cod === cod && p.id !== d.id)) erro("REPETIDO");
      if (!(valor > 0) || !(min >= 0) || min > 99999) erro("VALOR"); if (tipo === "pct" && valor > 50) erro("PCT"); if (tipo === "valor" && min < valor * 2) erro("MINIMO");
      if (!/^\d{4}-\d\d-\d\d$/.test(d.ate || "") || d.ate < chaveDia(Date.now())) erro("VALIDADE");
      const n = { cod, titulo, tipo, valor, min, cat, so1: !!d.so1, ate: d.ate }, p = b.promos.find(x => x.id === d.id);
      if (p) Object.assign(p, n); else { if (b.promos.length >= 12) erro("MUITASPROMOS"); b.promos.unshift(Object.assign({ id: uuid(), on: true }, n)) }
    });
  }
  function ligarPromo(id, on) { return muda(b => { const p = b.promos.find(x => x.id === id) || erro("SUMIU"); if (on && p.ate < chaveDia(Date.now())) erro("VALIDADE"); p.on = !!on }) }
  function apagarPromo(id) { return muda(b => { b.promos = b.promos.filter(x => x.id !== id) }) }
  function fidelidade(d) { return muda(b => { if ("on" in d) b.fidel.on = !!d.on; if ("meta" in d) { const n = Number(d.meta); if (!Number.isInteger(n) || n < 3 || n > 12) erro("META"); b.fidel.meta = n } if ("premio" in d) { const v = reais(d.premio); if (!(v > 0 && v <= 100)) erro("PREMIO"); b.fidel.premio = v } }) }
  /* ---------- aviso de promoção: só para quem aceitou, no máximo 3 por dia ---------- */
  const enviosHoje = b => b.envios.filter(t => t >= inicioDia(Date.now())).length;
  function avisarClientes(tit, txt) { return muda(b => { tit = limpa(tit, 50); txt = limpa(txt, 120); if (tit.length < 3 || txt.length < 3) erro("TEXTO"); if (enviosHoje(b) >= 3) erro("LIMITE"); const l = Object.keys(b.clientes).filter(k => b.clientes[k].promo); if (!l.length) erro("NINGUEM"); l.forEach(k => manda(b, k, "promo", tit, txt)); b.envios.push(Date.now()); return { n: l.length } }) }
  function indicacao(d) { return muda(b => { if ("on" in d) b.indica.on = !!d.on; if ("valor" in d) { const v = reais(d.valor); if (!(v >= 1 && v <= 50)) erro("VALORIND"); b.indica.valor = v } }) }

  /* ---------- equipe: cada entregador com a própria senha ---------- */
  function equipe(d) {
    return muda(b => {
      const nome = limpa(d.nome, 40), veiculo = limpa(d.veiculo, 30) || "Moto", zap = soNum(d.zap), pin = String(d.pin || ""), e = d.id && b.entregadores.find(x => x.id === d.id && x.on); if (d.id && !e) erro("SUMIU");
      if (nome.length < 2) erro("NOME"); if (zap && zap.length < 10) erro("ZAP"); if ((!e || pin) && !/^\d{4}$/.test(pin)) erro("PIN4");
      if (e) { Object.assign(e, { nome, veiculo, zap }); if (pin) { e.pin = pin; e.vs++; delete b.trava[e.id] } } else { if (b.entregadores.filter(x => x.on).length >= 30) erro("DADOS"); b.entregadores.push({ id: uuid(), nome, veiculo, zap, pin, vs: 1, on: true }) }
    });
  }
  function tirarEntregador(id) { return muda(b => { const e = b.entregadores.find(x => x.id === id) || erro("SUMIU"); if (b.pedidos.some(p => p.ent === id && ["separado", "rota"].includes(p.st))) erro("COMENTREGA"); e.on = false }) }
  function entrar(id, pin) {
    const r = muda(b => { const e = b.entregadores.find(x => x.id === id && x.on), t = b.trava[id] || { n: 0, ate: 0 }; if (!e) return "SUMIU"; if (t.ate > Date.now()) return "PINTRAVA"; if (String(pin) === e.pin) { delete b.trava[id]; return "" } t.n++; if (t.n >= MAX_TENTATIVAS) { t.n = 0; t.ate = Date.now() + 5 * MIN } b.trava[id] = t; return t.ate > Date.now() ? "PINTRAVA" : "PINERRADO" });
    if (r) erro(r);
  }

  /* ---------- produtos: criar, editar e apagar ---------- */
  const FOTO = { gas: "img/p13.jpg", agua: "img/agua-20l.jpg", outros: "img/sem-foto.svg" };
  function salvarProduto(d) {
    return muda(b => {
      const p = d.id && b.produtos.find(x => x.id === d.id); if (d.id && !p) erro("SUMIU");
      const nome = limpa(d.nome, 40), obs = limpa(d.obs, 60), cat = ["gas", "agua", "outros"].includes(d.cat) ? d.cat : erro("DADOS"), preco = reais(d.preco), completo = d.troca ? reais(d.completo) : 0;
      if (nome.length < 2) erro("NOMEPROD"); if (!(preco > 0) || preco > 99999) erro("VALOR"); if (d.troca && (!(completo > 0) || completo > 99999)) erro("VALOR"); if (d.troca && completo < preco) erro("MENOR");
      if (b.produtos.some(x => x.nome.toLowerCase() === nome.toLowerCase() && x !== p)) erro("PRODREPETE");
      const img = typeof d.img === "string" && (/^img\/[\w-]+\.(jpg|svg)$/.test(d.img) || (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.img) && d.img.length < 95000)) ? d.img : FOTO[cat];
      const n = { nome, obs, cat, img, preco, completo, vasilhame: d.troca ? (p && p.vasilhame) || (cat === "agua" ? "galão" : "botijão") : "" };
      if (p) Object.assign(p, n); else { if (b.produtos.length >= 30) erro("MUITOSPROD"); b.produtos.push(Object.assign({ id: uuid(), on: true }, n)) }
    });
  }
  function apagarProduto(id) { return muda(b => { if (b.produtos.length < 2) erro("UMPROD"); b.produtos = b.produtos.filter(x => x.id !== id) }) }
  function recomecar() { try { Object.keys(localStorage).filter(k => k.startsWith("gasagua:v2:")).forEach(k => localStorage.removeItem(k)) } catch (e) {} memoria = null; gravar(exemplo()); avisa() }

  return { FAIXAS, PAGAMENTOS, BAIRROS, MAX_QTD, lugar, uuid, soNum, limpa, reais, inicioDia, ouvir: f => ouvintes.add(f), publico, doCliente, doEntregador, doPainel, listaEntregadores: () => copia(ler().entregadores.filter(e => e.on).map(({ pin, zap, ...r }) => r)),
    endereco, criar, cancelarCliente, avaliar, pegar, sair, entregar, naoEntregou, mandar, concluir, cancelar, pagamento, voltar, produto, ajustes, recomecar,
    LOCAIS, avisos, chegando, avisarClientes, indicacao, equipe, tirarEntregador, entrar, salvarProduto, apagarProduto, CANAIS, SELOS, pedidoLoja, corrigir, editarCliente, pedirCodigo, confirmarCodigo, perfil, lembrete, apagarConta, simular, conta, promo, ligarPromo, apagarPromo, fidelidade };
})();
