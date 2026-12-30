/* Dados do app. É o ÚNICO lugar que lê e grava: para ligar no Supabase, trocar só o objeto Banco. */
const Banco = (() => {
  const CHAVE = "rendelab-salao-1";
  let mem = null;
  return {
    ler() { try { const t = localStorage.getItem(CHAVE); return t ? JSON.parse(t) : null } catch (e) { return mem } },
    gravar(E) { mem = E; try { localStorage.setItem(CHAVE, JSON.stringify(E)); return true } catch (e) { return false } },
    zerar() { mem = null; try { localStorage.removeItem(CHAVE) } catch (e) { } }
  };
})();

const VERSAO = 1;
/* Hora do exemplo: fora do expediente, a demonstração finge que são 10:40, para o dia aparecer em movimento. */
const Relogio = {
  hoje: () => Regras.iso(new Date()),
  modo: "", min: () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() },
  /* o modo é decidido quando o exemplo é criado e não muda no meio do uso */
  acerta: m => { Relogio.modo = m || (Relogio.min() >= 570 && Relogio.min() <= 1020 ? "real" : "exemplo"); return Relogio.modo },
  real: () => Relogio.modo === "real",
  agora: () => Relogio.real() ? Math.min(1080, Math.max(570, Relogio.min())) : 640
};

function exemplo(guardar) {
  const R = Regras, modo = Relogio.acerta(), hoje = Relogio.hoje(), agora = Relogio.agora();
  let sem = 20261230; const rnd = () => { sem |= 0; sem = sem + 0x6D2B79F5 | 0; let t = Math.imul(sem ^ sem >>> 15, 1 | sem); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }, um = l => l[Math.floor(rnd() * l.length)];
  const folga = R.dow(hoje) === 0 ? 1 : 0;   // fecha domingo; se hoje for domingo, o exemplo fecha na segunda
  const semana = (i, f, ai, af) => Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, d === folga ? null : { i, f, ai, af }]));

  const cfg = {
    nome: "Estúdio Dandara", cor: "#1F5868", logo: "", endereco: "Rua das Acácias, 120, Maranguape I, Paulista", tel: "(81) 90000-0100", insta: "estudiodandara.exemplo", tema: "auto", sozinha: "",
    cancela: 4, encaixe: true, sinal: { on: true, minimo: 150, pct: 30 }, fid: { on: true, meta: 10, premio: "uma hidratação de presente" },
    msg: {
      confirmar: "Oi, {nome}! Aqui é do {salao}. Seu horário é {dia} às {hora}: {servico}. Você confirma?",
      voltar: "Oi, {nome}! Aqui é do {salao}. Já faz {dias} dias do seu atendimento ({servico}). Quer que eu veja um horário esta semana?",
      vaga: "Oi, {nome}! Abriu um horário {dia} às {hora} para {servico}. Quer ficar com ele?"
    }
  };
  const equipe = [
    { id: "dan", nome: "Dandara Lins", funcao: "Cabeleireira e dona", foto: "img/pro-dandara.webp", comissao: 0, ativo: true, horario: semana(540, 1140, 720, 780) },
    { id: "jes", nome: "Jéssica Alves", funcao: "Manicure e alongamento", foto: "img/pro-jessica.webp", comissao: 60, ativo: true, horario: semana(540, 1140, 765, 825) },
    { id: "mar", nome: "Marina Couto", funcao: "Sobrancelha, cílios e escova", foto: "img/pro-marina.webp", comissao: 50, ativo: true, horario: semana(540, 1080, 780, 840) }
  ];
  const s = (id, nome, grupo, foto, preco, ap, b, volta, pros, desc, insp) => ({ id, nome, grupo, foto: "img/" + foto + ".webp", preco, ap, b, volta, pros, desc, insp: insp.map(x => "img/" + x + ".webp"), ativo: true });
  const servicos = [
    s("corte", "Corte", "Cabelo", "s-corte", 70, false, [40, 0, 0], 60, ["dan"], "Lavagem, corte e finalização rápida.", ["i-corte-1", "i-corte-2", "i-corte-3"]),
    s("cachos", "Corte cacheado e crespo", "Cabelo", "s-cachos", 110, false, [75, 0, 0], 75, ["dan"], "Corte a seco, respeitando o formato do cacho, com finalização.", ["i-cachos-1", "i-cachos-2"]),
    s("cor", "Coloração", "Cabelo", "s-coloracao", 180, true, [60, 40, 50], 40, ["dan"], "Raiz ou cabelo todo. O valor final depende do comprimento.", ["i-cor-1", "i-cor-2", "i-cor-3"]),
    s("escova", "Escova", "Cabelo", "s-escova", 55, true, [45, 0, 0], 14, ["mar", "dan"], "Lavagem e escova lisa ou modelada.", ["i-escova-1", "i-escova-2"]),
    s("hidra", "Hidratação", "Cabelo", "s-hidratacao", 80, false, [45, 0, 0], 21, ["mar", "dan"], "Máscara no lavatório e finalização, para todo tipo de cabelo.", []),
    s("mao", "Manicure", "Unhas", "s-mao", 35, false, [45, 0, 0], 14, ["jes", "mar"], "Cutícula, lixa e esmalte à sua escolha.", ["i-mao-1", "i-mao-2"]),
    s("pe", "Pedicure", "Unhas", "s-pe", 40, false, [50, 0, 0], 18, ["jes"], "Cutícula, lixa e esmalte nos pés.", []),
    s("decorada", "Unha decorada", "Unhas", "s-decorada", 60, true, [75, 0, 0], 14, ["jes"], "Esmaltação com desenho, pedra ou encapsulado.", ["i-decorada-1", "i-decorada-2", "i-decorada-3"]),
    s("along", "Alongamento em gel", "Unhas", "s-alongamento", 160, false, [120, 0, 0], 25, ["jes"], "Aplicação completa. Manutenção a cada 3 ou 4 semanas.", ["i-along-1", "i-along-2"]),
    s("sobr", "Sobrancelha", "Olhar", "s-sobrancelha", 40, false, [30, 0, 0], 20, ["mar", "jes"], "Limpeza e desenho com pinça, conforme o seu rosto.", ["i-sobr-1"]),
    s("cilios", "Extensão de cílios", "Olhar", "s-cilios", 150, false, [90, 0, 0], 21, ["mar"], "Fio a fio, efeito natural.", ["i-cilios-1"])
  ];
  const E = { v: VERSAO, dia: hoje, modo, mexeu: false, seq: 1, eu: "", cfg, equipe, servicos, clientes: [], ags: [], bloqueios: [], espera: [], avisos: [] };
  if (guardar) { Object.assign(E.cfg, guardar.cfg); E.equipe = guardar.equipe; E.servicos = guardar.servicos }
  const temPro = id => E.equipe.some(p => p.id === id), temServ = id => E.servicos.some(x => x.id === id);

  let nc = 10;
  const cli = (nome, o) => { const c = Object.assign({ id: "c" + (++nc), nome, tel: "(81) 90000-0" + String(100 + nc).slice(-3), pref: "", formula: "", alergia: "", obs: "", usados: 0 }, o); E.clientes.push(c); return c.id };
  const poe = (c, pid, dia, ini, sids, st, o) => {
    if (!temPro(pid) || !sids.every(temServ)) return null;
    const its = sids.map(x => R.item(E, x, pid)); if (!R.cabe(E, pid, dia, ini, its).ok) return null;
    const a = Object.assign({ id: "a" + (E.seq++), cli: c, pro: pid, dia, ini, itens: its, st, obs: "", foto: "", sinal: 0, orig: "app" }, o);
    if (st === "feito") a.pag = um(["Pix", "Pix", "Cartão", "Dinheiro"]);
    E.ags.push(a); return a;
  };
  const acha = (c, pid, dia, sids, st, o) => { if (!temPro(pid) || !sids.every(temServ)) return null; const h = R.horarios(E, sids, Object.fromEntries(sids.map(x => [x, pid])), dia, {}); if (!h.length) return null; const k = h[Math.floor(rnd() * h.length)]; return poe(c, pid, dia, k.ini, sids, st, o) };
  const util = d => { while (R.dow(d) === folga) d = R.mais(d, 1); return d };
  const antes = d => { while (R.dow(d) === folga) d = R.mais(d, -1); return d };

  E.bloqueios.push({ id: "b1", pro: "mar", dia: util(R.mais(hoje, 3)), ini: 840, fim: 1080, motivo: "Curso" });

  /* ---- o dia de hoje, montado à mão ---- */
  const c = {
    renata: cli("Renata Bezerra", { formula: "Raiz 6.0 com ox 20 volumes, 40 min. Pontas 7.1.", pref: "Café sem açúcar. Prefere pouca conversa.", alergia: "Coceira com amônia. Usar linha sem amônia." }),
    sonia: cli("Sônia Tavares", { pref: "Corte na altura do ombro." }), luana: cli("Luana Pimentel", { pref: "Cacho 3C. Não gosta de creme pesado.", obs: "Quer deixar crescer até junho." }),
    ivone: cli("Ivone Cavalcanti", {}), pat: cli("Patrícia Melo", { formula: "8.1 na raiz, ox 30, 35 min. Matizar no fim." }),
    bia: cli("Bia Santana", {}), graca: cli("Graça Monteiro", { pref: "Lixa redonda, cutícula de leve." }), thais: cli("Thaís Barros", { pref: "Formato amendoado, tom claro." }),
    pri: cli("Priscila Nunes", { alergia: "Acetona irrita a pele. Usar removedor sem acetona." }), julia: cli("Júlia Farias", {}),
    katia: cli("Kátia Rocha", { obs: "Já faltou duas vezes. Pedir sinal." }), carol: cli("Carol Amorim", { pref: "Curvatura C, 11 mm." }), lucia: cli("Lúcia Ferraz", {}), ana: cli("Ana Paula Reis", {}), nanda: cli("Fernanda Luz", {}),
    camila: cli("Camila Freitas", { pref: "Esmalte claro no dia a dia." }), vera: cli("Vera Lúcia Prado", {}), paula: cli("Paula Galvão", {}), dora: cli("Dora Queiroz", {})
  };
  E.eu = c.camila;
  const H = (k, pid, ini, sids, st, o) => {
    const f = ini + sids.reduce((t, x) => t + (temServ(x) ? R.soma(R.serv(E, x).b) : 0), 0);
    const s2 = st === "faltou" ? (ini + 20 < agora ? "faltou" : "marcado") : f <= agora ? "feito" : ini <= agora ? "atendendo" : ini - agora <= 15 ? "chegou" : st;
    const a = poe(c[k], pid, hoje, ini, sids, s2, o); if (a && s2 === "chegou") a.chegou = agora - 4; return a;
  };
  H("renata", "dan", 540, ["cor"], "confirmado", { sinal: 54 }); H("sonia", "dan", 600, ["corte"], "confirmado"); H("luana", "dan", 780, ["cachos"], "marcado", { foto: "img/i-cachos-1.webp", obs: "Queria um volume parecido com o da foto." });
  H("ivone", "dan", 870, ["hidra"], "confirmado"); H("pat", "dan", 990, ["cor"], "confirmado", { sinal: 54 });
  H("bia", "jes", 540, ["mao"], "confirmado"); H("graca", "jes", 585, ["pe"], "confirmado"); H("thais", "jes", 645, ["along"], "confirmado", { sinal: 48 }); H("pri", "jes", 840, ["mao", "pe"], "marcado"); H("julia", "jes", 1020, ["decorada"], "marcado", { foto: "img/i-decorada-1.webp" });
  H("katia", "mar", 540, ["sobr"], "faltou"); H("carol", "mar", 575, ["cilios"], "confirmado", { sinal: 45 }); H("lucia", "mar", 690, ["sobr"], "confirmado"); H("ana", "mar", 840, ["sobr"], "marcado"); H("nanda", "mar", 885, ["escova"], "confirmado");

  /* ---- a cliente da demonstração ---- */
  const eDia = util(R.mais(hoje, 2));
  poe(c.camila, "jes", eDia, 600, ["mao"], "marcado");
  [13, 28, 41, 56, 70, 84, 98].forEach((n, i) => { const d = antes(R.mais(hoje, -n)); poe(c.camila, "jes", d, i % 3 === 1 ? 840 : 600, i % 3 === 2 ? ["mao", "pe"] : ["mao"], "feito") });

  Object.values(c).filter(id => id !== c.camila).forEach((id, i) => {   // quem vem hoje também já veio antes
    const a = E.ags.find(x => x.cli === id && x.dia === hoje), sids = a ? a.itens.map(x => x.s) : [["mao"], ["cilios"], ["corte"]][i % 3], pid = a ? a.pro : ["jes", "mar", "dan"][i % 3], v = temServ(sids[0]) ? R.serv(E, sids[0]).volta : 20;
    for (let k = 1; k < 4; k++) acha(id, pid, antes(R.mais(hoje, -k * v - (i % 4))), sids, id === c.katia && k > 1 ? "faltou" : "feito");
  });

  /* ---- clientela: cada uma volta no próprio ritmo ---- */
  const P = "Adriana,Alice,Amanda,Andréa,Bruna,Cecília,Clara,Cristina,Daniela,Débora,Elaine,Eliane,Fabiana,Flávia,Gabriela,Helena,Isabel,Janaína,Joana,Karina,Larissa,Letícia,Lívia,Lorena,Luciana,Márcia,Mariana,Michele,Mônica,Natália,Olívia,Rafaela,Raquel,Regina,Rita,Rosana,Sandra,Silvana,Simone,Tatiana,Valéria,Vanessa,Viviane,Yasmin,Zélia,Aline,Beatriz,Camile,Edna,Glória,Heloísa,Irene,Jaqueline,Kelly,Lia,Marta,Nívea,Paloma,Rute,Selma".split(",");
  const U = "Silva,Souza,Lima,Barbosa,Ramos,Correia,Teixeira,Cunha,Peixoto,Medeiros,Duarte,Campos,Moura,Vasconcelos,Aragão,Leal".split(",");
  const PLANO = [[["mao"], "jes", 9], [["mao", "pe"], "jes", 16], [["cor"], "dan", 38], [["sobr"], "mar", 19], [["cilios"], "mar", 21], [["escova"], "mar", 8], [["corte"], "dan", 48], [["along"], "jes", 24], [["cachos"], "dan", 55], [["hidra"], "mar", 17], [["decorada"], "jes", 14], [["escova"], "dan", 10]];
  const FORM = ["5.0 na raiz, ox 20, 35 min.", "7.3 com ox 30, 40 min.", "Tonalizante 6.7, sem amônia.", "4.0 e 5.0 meio a meio, ox 20."];
  const sumidas = [], cheio = util(R.mais(hoje, 1)), futuro = [];
  [...P, ...P, ...P].forEach((n, i) => {
    const [sids, pid, cada] = PLANO[(i + Math.floor(i / 60) * 5) % PLANO.length], id = cli(n + " " + U[(i * 7 + Math.floor(i / 60) * 3) % U.length], sids[0] === "cor" ? { formula: um(FORM) } : {});
    const some = i % 23 === 3 ? cada + 4 + Math.floor(rnd() * 24) : 0;   // estas passaram da hora de voltar
    let d = -100 + Math.floor(rnd() * cada);
    for (; d < (some ? -some + 1 : 0); d += Math.max(5, cada + Math.floor(rnd() * 5) - 2)) {
      const st = rnd() < .055 ? "faltou" : "feito"; acha(id, pid, antes(R.mais(hoje, d)), sids, st, { orig: rnd() < .6 ? "app" : "salao" });
    }
    if (some) sumidas.push(id); else if (d < 15) futuro.push([id, pid, Math.max(1, d), sids]);
  });
  futuro.forEach(([id, pid, d, sids]) => acha(id, pid, util(R.mais(hoje, d)), sids, d < 4 && rnd() < .85 ? "confirmado" : "marcado"));
  /* ---- amanhã sem vaga, para a lista de espera fazer sentido ---- */
  const ids = E.clientes.map(x => x.id);
  R.equipe(E).forEach(p => { for (let v = 0; v < 40; v++) { const g = R.vagos(E, p.id, cheio); if (!g.length) break; let ok = false; const op = ["mao", "sobr", "corte", "escova", "hidra", "pe", "decorada", "cachos"].filter(x => temServ(x) && R.serv(E, x).pros.includes(p.id)); for (const x of g) { const t = op.filter(z => R.cabe(E, p.id, cheio, x.i, [R.item(E, z, p.id)]).ok).sort(() => rnd() - .5); if (t.length) { const livre = ids.filter(q => !E.ags.some(a => a.cli === q && a.dia >= hoje)); poe(um(livre.length ? livre : ids), p.id, cheio, x.i, [t[0]], rnd() < .8 ? "confirmado" : "marcado"); ok = true; break } } if (!ok) break } });
  const w = (cl, servs, pid, dia, turno) => { if (servs.every(temServ)) E.espera.push({ id: "w" + (E.seq++), cli: cl, servs, pro: pid, dia, turno, st: "esperando" }) };
  w(c.vera, ["mao"], "", hoje, "tarde"); w(c.paula, ["cilios"], "mar", cheio, "qualquer"); w(c.dora, ["corte"], "dan", cheio, "tarde");
  return E;
}
if (typeof module !== "undefined") module.exports = { exemplo, Relogio };
