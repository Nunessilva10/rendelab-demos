/* App da oficina · dados
   Tudo o que é lido e gravado passa por BANCO, neste arquivo.
   Para virar produto: trocar BANCO.ler e BANCO.gravar por chamadas ao Supabase. O resto do app não muda. */
const DIA = 864e5, MES = 30.44 * DIA, MIN = 6e4;

const BANCO = {
  chave: "rendelab-oficina-2",
  ler() { try { return JSON.parse(localStorage.getItem(this.chave)) } catch (e) { return null } },
  gravar(tudo) { try { localStorage.setItem(this.chave, JSON.stringify(tudo)); return true } catch (e) { return false } },
  aoMudarEmOutraJanela(fn) { addEventListener("storage", e => { if (e.key === this.chave && e.newValue) { try { fn(JSON.parse(e.newValue)) } catch (x) {} } }) }
};

/* Serviços. n: nome, c: nome curto, foto, pq: por que importa.
   Preço, km e meses são EXEMPLOS e podem ser trocados em Ajustes. O certo de cada carro está no manual. */
const TIPOS = {
  oleo: { n: "Troca de óleo e filtro", c: "Óleo", foto: "servico-oleo", pq: "O óleo protege o motor. Velho, ele perde a força e o motor gasta mais rápido." },
  freio: { n: "Pastilhas de freio", c: "Freio", foto: "servico-freio", pq: "A pastilha gasta demora mais para parar o carro e pode estragar o disco, que é mais caro." },
  alinha: { n: "Alinhamento e balanceamento", c: "Alinhamento", foto: "servico-alinhamento", pq: "Evita que o pneu gaste torto e que o carro puxe para um lado." },
  pneu: { n: "Troca de pneus", c: "Pneus", foto: "servico-pneu", pq: "Pneu careca escorrega na chuva e pode dar multa." },
  bateria: { n: "Bateria", c: "Bateria", foto: "servico-bateria", pq: "Bateria no fim da vida deixa o carro sem ligar, quase sempre na pior hora." },
  susp: { n: "Suspensão", c: "Suspensão", foto: "servico-suspensao", pq: "Segura o carro firme nas curvas e nos buracos." },
  filtro: { n: "Filtro de ar", c: "Filtro de ar", foto: "servico-filtro", pq: "Filtro sujo faz o carro perder força e beber mais." },
  correia: { n: "Correia dentada", c: "Correia", foto: "servico-correia", pq: "Se ela arrebentar com o carro andando, o conserto do motor sai caro." },
  arref: { n: "Água do radiador", c: "Radiador", foto: "servico-arrefecimento", pq: "Mantém o motor na temperatura certa." },
  velas: { n: "Velas", c: "Velas", foto: "servico-velas", pq: "Vela gasta faz o carro falhar, gastar mais combustível e demorar para pegar." },
  fluido: { n: "Fluido de freio", c: "Fluido de freio", foto: "servico-fluido", pq: "Com o tempo ele junta água e o freio perde força, mesmo com pouca quilometragem." },
  comb: { n: "Filtro de combustível", c: "Filtro de comb.", foto: "servico-combustivel", pq: "Segura a sujeira do tanque antes de chegar ao motor." },
  cabine: { n: "Filtro do ar-condicionado", c: "Filtro do ar-cond.", foto: "servico-cabine", pq: "Sujo, deixa cheiro ruim e o ar gela menos." },
  motor: { n: "Revisão geral", c: "Revisão", foto: "servico-motor", pq: "" },
  outro: { n: "Outro serviço", c: "Outros", foto: "", pq: "" }
};
const COMUNS = ["oleo", "freio", "alinha", "pneu", "bateria", "susp", "filtro", "motor"];
/* Os outros itens do plano: aparecem em "Mais serviços" */
const OUTROS = ["correia", "arref", "velas", "fluido", "comb", "cabine", "outro"];
const MOTIVOS = { oleo: "Troca de óleo e filtro", freio: "Freio", alinha: "Alinhamento", pneu: "Pneus", bateria: "Bateria", susp: "Suspensão", filtro: "Filtro de ar", motor: "Revisão geral", correia: "Correia dentada", arref: "Água do radiador", velas: "Velas", fluido: "Fluido de freio", comb: "Filtro de combustível", cabine: "Filtro do ar-condicionado" };
const CORES = ["#1D4F91", "#B3261E", "#0B5C6B", "#C2410C", "#5B2A86", "#23272E", "#8A6D00", "#A31556"];

function tabelaPadrao() {
  return {
    oleo: { v: 189, km: 10000, m: 12 }, freio: { v: 320, km: 30000, m: 36 }, alinha: { v: 120, km: 10000, m: 12 }, pneu: { v: 1480, km: 45000, m: 60 },
    bateria: { v: 480, km: 0, m: 36 }, susp: { v: 460, km: 40000, m: 36 }, filtro: { v: 58, km: 20000, m: 24 }, correia: { v: 540, km: 60000, m: 48 },
    arref: { v: 160, km: 50000, m: 36 }, velas: { v: 180, km: 40000, m: 48 }, fluido: { v: 90, km: 0, m: 24 }, comb: { v: 55, km: 20000, m: 24 }, cabine: { v: 96, km: 15000, m: 12 }, motor: { v: 250, km: 0, m: 0 }, outro: { v: 0, km: 0, m: 0 }
  };
}

/* Próximos dias de atendimento: pula domingo e feriado nacional de data fixa */
const FERIADOS = ["01/01", "21/04", "01/05", "07/09", "12/10", "02/11", "15/11", "20/11", "25/12"];
const ddmm = t => new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const meioDia = t => new Date(t).setHours(12, 0, 0, 0);
function proximosDias(n) {
  const r = [], d = new Date(); d.setHours(12, 0, 0, 0);
  while (r.length < n) { d.setDate(d.getDate() + 1); if (d.getDay() && !FERIADOS.includes(ddmm(d))) r.push(d.getTime()) }
  return r;
}
const horasDo = dia => new Date(dia).getDay() === 6 ? ["08:00", "09:30", "11:00"] : ["08:00", "09:30", "11:00", "14:00", "15:30", "17:00"];

/* Exemplos: datas sempre contadas a partir de hoje */
function exemplos() {
  const h = Date.now(), T = tabelaPadrao(), dias = proximosDias(6);
  const it = (t, v, n) => ({ t, n: n || TIPOS[t].n, v, km: T[t].km, m: T[t].m });
  let k = 0; const s = (carro, dias, km, itens, x) => Object.assign({ id: "s" + ++k, carro, data: h - dias * DIA, km, itens, garantia: 90, obs: "", foto: "", st: "ok" }, x);
  return {
    v: 2, criado: h,
    oficina: { nome: "Oficina Modelo", cor: CORES[0], logo: "", capa: "", tel: "(81) 90000-0000" },
    tabela: T,
    carros: [
      { id: "c1", kms: [{ d: h - 340 * DIA, km: 50700, de: "cli" }, { d: h - 250 * DIA, km: 53400, de: "cli" }, { d: h - 170 * DIA, km: 55900, de: "cli" }, { d: h - 92 * DIA, km: 58350, de: "cli" }, { d: h - 25 * DIA, km: 60580, de: "cli" }, { d: h - 6 * DIA, km: 61240, de: "cli" }], placa: "MDL0A26", modelo: "Hyundai HB20", ano: 2017, km: 61240, kmEm: h - 6 * DIA, dono: "Camila", tel: "(81) 90000-0001", foto: "fotos/carro-hb20.webp" },
      { id: "c2", kms: [{ d: h - 210 * DIA, km: 80400, de: "cli" }, { d: h - 68 * DIA, km: 87000, de: "cli" }, { d: h - 38 * DIA, km: 88300, de: "cli" }], placa: "MDL2B21", modelo: "Fiat Strada Adventure", ano: 2016, km: 88300, kmEm: h - 38 * DIA, dono: "Camila", tel: "(81) 90000-0001", foto: "fotos/carro-strada.webp" },
      { id: "c3", kms: [{ d: h - 140 * DIA, km: 93500, de: "cli" }, { d: h - 35 * DIA, km: 96700, de: "cli" }, { d: h - 3 * DIA, km: 97850, de: "cli" }], placa: "MDL3C17", modelo: "Chevrolet Onix", ano: 2018, km: 97850, kmEm: h - 3 * DIA, dono: "Arnaldo", tel: "(81) 90000-0002", foto: "fotos/carro-onix.webp" },
      { id: "c4", kms: [{ d: h - 200 * DIA, km: 29300, de: "cli" }, { d: h - 90 * DIA, km: 31900, de: "cli" }, { d: h - 1 * DIA, km: 33900, de: "cli" }], placa: "MDL4D22", modelo: "Volkswagen Polo", ano: 2023, km: 33900, kmEm: h - 1 * DIA, dono: "Renata", tel: "(81) 90000-0003", foto: "fotos/carro-polo.webp" },
      { id: "c5", kms: [{ d: h - 230 * DIA, km: 120900, de: "cli" }, { d: h - 20 * DIA, km: 128400, de: "cli" }], placa: "MDL5E15", modelo: "Toyota Corolla", ano: 2012, km: 128400, kmEm: h - 20 * DIA, dono: "Josué", tel: "(81) 90000-0004", foto: "fotos/carro-corolla.webp" }
    ],
    servicos: [
      s("c1", 640, 41900, [it("correia", 520), it("arref", 150), it("velas", 170)]),
      s("c1", 402, 48900, [it("bateria", 430)], { st: "meu", garantia: 0, obs: "Comprei em outra loja." }),
      s("c1", 330, 51000, [it("cabine", 90)]),
      s("c1", 288, 52300, [it("oleo", 189), it("filtro", 58), it("comb", 50)]),
      s("c1", 214, 54500, [it("alinha", 120)], { garantia: 30 }),
      s("c1", 121, 57450, [it("freio", 320), it("fluido", 90)], { obs: "Discos medidos e dentro do limite." }),
      s("c1", 47, 59800, [it("susp", 460, "Suspensão dianteira")], { obs: "Trocadas as bieletas. O barulho parou." }),
      s("c2", 905, 56000, [it("freio", 290)]),
      s("c2", 320, 75800, [it("pneu", 1480), it("alinha", 120), it("velas", 190), it("fluido", 90)]),
      s("c2", 96, 85800, [it("oleo", 210), it("filtro", 58), it("comb", 55), it("alinha", 120)]),
      s("c3", 338, 88200, [it("oleo", 189)]),
      s("c3", 190, 92100, [it("freio", 320), it("fluido", 90), it("alinha", 120)]),
      s("c3", 75, 95300, [it("bateria", 480)]),
      s("c4", 398, 24600, [it("oleo", 199)]),
      s("c4", 1, 33880, [it("alinha", 120)], { st: "pend", garantia: 0, em: h - 52 * MIN }),
      s("c5", 410, 114900, [it("susp", 520), it("velas", 210), it("fluido", 90), it("alinha", 120)]),
      s("c5", 130, 124100, [it("oleo", 210), it("filtro", 58)]),
      s("c5", 128, 124150, [it("alinha", 120)], { garantia: 30 })
    ],
    orcs: [{ id: "o1", carro: "c1", em: h - 26 * 60 * MIN, st: "enviado", obs: "Vimos isso na última visita. Dá para fazer junto com a troca de óleo.", itens: [{ ...it("oleo", 189), sim: true }, { ...it("cabine", 96), sim: true }] }],
    agenda: [
      { id: "a1", carro: "c3", dia: dias[0], hora: "09:30", t: "oleo", obs: "", st: "pedido", em: h - 12 * MIN },
      { id: "a2", carro: "c5", dia: meioDia(h), hora: "09:30", t: "motor", obs: "", st: "chegou", em: h - 3 * DIA },
      { id: "a3", carro: "c2", dia: meioDia(h), hora: "14:00", t: "freio", obs: "Está fazendo barulho quando freia.", st: "confirmado", em: h - 2 * DIA }
    ],
    chamados: {}
  };
}

/* Quem já tinha mexido na demonstração antiga continua com os dados dele: aqui eles ganham o que é novo */
function atualiza(d) {
  const T = tabelaPadrao(); Object.keys(T).forEach(t => { if (!d.tabela[t]) d.tabela[t] = T[t] });
  d.carros.forEach(c => { if (!Array.isArray(c.kms)) c.kms = c.km ? [{ d: c.kmEm || Date.now(), km: c.km, de: "cli" }] : [] });
  return d;
}
