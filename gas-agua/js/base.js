/* Peças usadas pelos três apps: textos, avisos, folha, botão de voltar e barra líquida (vindas do cardápio do Luau) */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = t => String(t == null ? "" : t).replace(/[&<>"'`]/g, c => "&#" + c.charCodeAt(0) + ";");
const fmt = n => "R$ " + Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const valor = t => { t = String(t).replace(/[^\d,.]/g, ""); if (t.includes(",")) t = t.replace(/\./g, "").replace(",", "."); return parseFloat(t) || 0 };
const hora = t => new Date(t).toTimeString().slice(0, 5);
const telBonito = t => { t = api.soNum(t); return t.length < 3 ? t : "(" + t.slice(0, 2) + ") " + (t.length > 10 ? t.slice(2, 7) + "-" + t.slice(7) : t.length > 6 ? t.slice(2, 6) + "-" + t.slice(6) : t.slice(2)) };
const MODOS = { troca: "Troca do vasilhame", novo: "Com vasilhame novo", fardo: "Fardo fechado" };
const STATUS = { novo: "Recebido", separado: "Com o entregador", rota: "Saiu para entrega", entregue: "Entregue", cancelado: "Cancelado" };
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
function nomeDia(k) { const [a, m, d] = k.split("-").map(Number), t = new Date(a, m - 1, d), n = Math.round((t - api.inicioDia(Date.now())) / 864e5); return (n === 0 ? "Hoje" : n === 1 ? "Amanhã" : DIAS[t.getDay()][0].toUpperCase() + DIAS[t.getDay()].slice(1)) + ", " + String(d).padStart(2, "0") + "/" + String(m).padStart(2, "0") }
const quandoTxt = q => q.tipo === "agendado" ? nomeDia(q.dia) + ", " + api.FAIXAS[q.faixa].nome.toLowerCase() : "O quanto antes";
const localEnd = e => [e.local && e.local !== "Casa" ? e.local : "", e.compl].filter(Boolean).join(", ");
const linhaEnd = e => e.rua + ", " + e.num + (e.compl ? ", " + e.compl : "") + ", " + e.bairro;
const qtdItens = p => p.itens.reduce((a, i) => a + i.qtd, 0);
const resumo = p => p.itens.map(i => i.qtd + "x " + i.nome).join(", ");
const paga = p => api.PAGAMENTOS[p.pag.tipo];
const quanto = p => p.tipo === "pct" ? String(p.valor).replace(".", ",") + "%" : "R$ " + String(p.valor).replace(".", ",");
const estrelas = n => '<span class="est" aria-label="' + n + ' de 5 estrelas">' + "★★★★★☆☆☆☆☆".slice(5 - n, 10 - n) + "</span>";

const ERROS = { FECHADO: "A distribuidora fechou agora. Escolha um horário para agendar.", PRECO: "Um preço mudou. Confira o total e envie de novo.", SUMIU: "Isso não está mais disponível.", MUITOS: "Você já tem 3 pedidos abertos. Espere um deles chegar.", NOME: "Escreva seu nome.", ZAP: "Escreva o WhatsApp com DDD.", ENDERECO: "Preencha rua, número e bairro.", VAZIO: "Sua sacola está vazia.", QTD: "Cada item vai até " + api.MAX_QTD + " unidades por pedido.", AGENDA: "Esse horário não está mais disponível. Escolha outro.", PAGAMENTO: "Escolha como vai pagar.", TROCO: "O troco precisa ser para um valor maior que o total.", TARDE: "O entregador já saiu com o seu pedido.", MUDOU: "Isso mudou em outra tela. Já atualizei aqui.", JA_PEGO: "Outro entregador já pegou esse pedido.", CODIGO: "Código errado. Confira com o cliente.", TRAVOU: "Muitas tentativas erradas. Use a opção sem código.", VALOR: "Confira o valor.", MENOR: "Com vasilhame novo não pode custar menos que a troca.", PRAZO: "O prazo vai de 10 a 180 minutos.", HORARIO: "O horário de fechar precisa ser depois do de abrir.", DADOS: "Confira os dados preenchidos.",
  CADASTRO: "Confirme seu número para continuar.", CELULAR: "Para SMS, use um celular com DDD.", EMAIL: "Confira o e-mail.", CODCAD: "Código errado. Confira a mensagem.", VENCEU: "Esse código venceu. Peça outro.", MUITASCOD: "Muitas tentativas. Peça outro código.", ABERTO: "Você tem pedido em andamento. Espere a entrega para apagar.",
  CUPOM: "Esse cupom não existe ou saiu do ar.", CUPOMFIM: "Esse cupom já venceu.", USADO: "Você já usou esse cupom.", SO1: "Esse cupom é só para o primeiro pedido.", SOGAS: "Esse desconto vale para gás. Coloque um botijão na sacola.", SOAGUA: "Esse desconto vale para água. Coloque um galão na sacola.", SEMSELO: "Ainda faltam selos para o prêmio.",
  COMPL: "Coloque o complemento, como bloco e número.", CODIND: "Código de indicação não encontrado.", INDTARDE: "A indicação vale só antes do primeiro pedido.", SEMINDICA: "Você ainda não tem prêmio de indicação.", SOOUTROS: "Esse desconto não vale para gás e água.", VALORIND: "O valor vai de R$ 1 a R$ 50.",
  TEXTO: "Escreva o título e a mensagem.", LIMITE: "Já foram 3 avisos hoje. Mais que isso, o cliente desliga.", NINGUEM: "Nenhum cliente aceitou receber promoções ainda.", PIN4: "A senha tem 4 números.", PINERRADO: "Senha errada.", PINTRAVA: "Muitas tentativas. Espere 5 minutos ou peça outra senha à loja.", COMENTREGA: "Ele tem entrega em andamento. Passe para outro antes.", NOMEPROD: "Escreva o nome do produto.", PRODREPETE: "Já existe um produto com esse nome.", MUITOSPROD: "São no máximo 30 produtos nesta demonstração.", UMPROD: "Deixe pelo menos um produto.",
  METODO: "Essa forma de pagamento não está disponível agora.", UMPAG: "Deixe pelo menos uma forma de pagamento ligada.", SEMITEM: "Escolha pelo menos um produto.", ZAPREPETE: "Já existe um cliente com esse número.",
  TITULO: "Escreva o título da promoção.", NOMECUPOM: "O código usa de 3 a 15 letras ou números, sem espaço.", REPETIDO: "Já existe uma promoção com esse código.", PCT: "O desconto em % vai até 50.", MINIMO: "O pedido mínimo precisa ser pelo menos o dobro do desconto.", VALIDADE: "A validade precisa ser de hoje em diante.", MUITASPROMOS: "São no máximo 12 promoções. Apague uma antiga.", META: "O cartão vai de 3 a 12 selos.", PREMIO: "O prêmio vai de R$ 1 a R$ 100." };
const comDado = c => /^(ESGOTOU|MIN):/.test(c);
const msgErro = e => { const c = String(e && e.message || e); if (c.startsWith("MIN:")) { const [, v, cat] = c.split(":"); return "Faltam " + fmt(v) + (cat === "gas" ? " em gás" : cat === "agua" ? " em água" : "") + " para usar esse cupom." } return c.startsWith("ESGOTOU:") ? c.slice(8) + " acabou de esgotar." : ERROS[c] || "Não deu certo. Tente de novo." };
/* roda uma ação da api; se a regra negar, mostra o motivo e devolve false */
function tenta(f, ok) { try { const r = f(); if (ok) toast(ok); return r === undefined ? true : r } catch (e) { if (!ERROS[e.message] && !comDado(String(e.message))) console.error(e); toast(msgErro(e)); pintaTudo(); return false } }

/* guarda de cada aparelho, separada do "banco" */
const guarda = { ler(k, d) { try { const v = localStorage.getItem("gasagua:v2:" + k); return v ? JSON.parse(v) : d } catch (e) { return d } }, gravar(k, v) { try { localStorage.setItem("gasagua:v2:" + k, JSON.stringify(v)) } catch (e) {} } };

/* ---------- telas, folha e botão de voltar do celular ---------- */
let tela = "", inicio = "", pintar = () => {};
const aberta = () => $("#modal").classList.contains("on");
let voltaFoco = null;
function abrir(html, rotulo) {
  if (!aberta()) voltaFoco = document.activeElement;
  $("#folha").innerHTML = '<div class="alca" aria-hidden="true"></div><div class="topo-x"><button class="fecha" data-a="fechar" aria-label="Fechar">' + ico("x", 20) + "</button></div>" + html; $("#modal").setAttribute("aria-label", rotulo || "Detalhes"); $("#modal").classList.add("on"); $("#folha").scrollTop = 0; $("#folha").focus({ preventScroll: true }); historico();
}
function fechar() { $("#modal").classList.remove("on"); $("#folha").innerHTML = ""; if (voltaFoco && voltaFoco.isConnected) voltaFoco.focus({ preventScroll: true }); historico() }
function mostra(t) { const mudou = t !== tela; tela = t; $$(".tela").forEach(x => x.classList.toggle("on", x.id === "t-" + t)); document.body.dataset.tela = t; pintaTudo(true); if (mudou) scrollTo(0, 0) }
function ir(t) { if (aberta()) fechar(); mostra(t); historico() }
const nivel = () => (tela !== inicio ? 1 : 0) + (aberta() ? 1 : 0), passo = () => (history.state && history.state.n) || 0;
let esperando = false, th;
const emQuadro = window.parent !== window;   // dentro do menu lado a lado o voltar do navegador fica livre
function historico() { if (emQuadro) return; clearTimeout(th); th = setTimeout(acerta, 0) }
function acerta() { if (esperando) return; let p = passo(); const n = nivel(); if (n > p) while (p < n) history.pushState({ n: ++p }, ""); else if (n < p) { esperando = true; history.go(n - p) } }
addEventListener("popstate", () => { if (esperando) { esperando = false; return acerta() } while (nivel() > passo()) { if (aberta()) { $("#modal").classList.remove("on"); $("#folha").innerHTML = "" } else mostra(inicio) } });
addEventListener("keydown", e => {
  if (!aberta()) return; if (e.key === "Escape") return fechar();
  if (e.key === "Tab") { const f = [...$("#folha").querySelectorAll("button:not(:disabled),input,select,textarea,a[href]")]; if (!f.length) return; const a = document.activeElement; if (e.shiftKey && (a === f[0] || a === $("#folha"))) { e.preventDefault(); f[f.length - 1].focus() } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus() } }
});

/* puxar a janela para baixo, pela parte de cima, também fecha */
(function () {
  const f = $("#folha"); if (!f) return; let y0 = null, d = 0;
  f.addEventListener("touchstart", e => { const y = e.touches[0].clientY; y0 = e.touches.length === 1 && f.scrollTop <= 0 && y - f.getBoundingClientRect().top < 56 && !e.target.closest("button,input") ? y : null; d = 0 }, { passive: true });
  f.addEventListener("touchmove", e => { if (y0 === null) return; d = Math.max(0, e.touches[0].clientY - y0); f.style.transform = d ? "translateY(" + d + "px)" : "" }, { passive: true });
  const solta = () => { if (y0 === null) return; y0 = null; f.style.transform = ""; if (d > 80) fechar() }; f.addEventListener("touchend", solta); f.addEventListener("touchcancel", solta);
})();

/* repinta sem atrapalhar quem está digitando */
let ficou = false;
const digitando = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !["checkbox", "radio"].includes(a.type) && !!a.closest(".tela") };
function pintaTudo(forca) { if (!forca && digitando()) { ficou = true; return } ficou = false; pintar(); pintaBarra() }
addEventListener("focusout", () => setTimeout(() => { if (ficou && !digitando()) pintaTudo() }, 150));

/* um só ouvinte de toque: data-a="acao" chama ACOES.acao(botao) */
const ACOES = { fechar, ir: b => ir(b.dataset.v) };
document.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b && !b.disabled) { const f = Object.hasOwn(ACOES, b.dataset.a) && ACOES[b.dataset.a]; if (f) f(b, e); return } if (e.target.id === "modal") fechar() });

let tt;
function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => el.classList.remove("on"), 3400) }

/* som de aviso, sem arquivo externo; o navegador só libera depois do primeiro toque */
let som = null;
function ligaSom() { try { const C = window.AudioContext || window.webkitAudioContext; if (!som && C) som = new C(); if (som && som.state === "suspended") som.resume().catch(() => {}) } catch (e) {} }
document.addEventListener("pointerdown", ligaSom);
function toca() { if (!som || som.state !== "running") return false; const t = som.currentTime; [[659, 0], [880, .15], [1047, .32]].forEach(([f, d]) => { const o = som.createOscillator(), g = som.createGain(); o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(.25, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + .24); o.connect(g).connect(som.destination); o.start(t + d); o.stop(t + d + .27) }); return true }

/* ---------- avisos: faixa no topo, som, sino com histórico e notificação do celular ---------- */
const Avisos = (function () {
  const ICO = { entrega: "bike", rota: "bike", perto: "navigation", entregue: "checkCircle", promo: "presente", premio: "presente", cancelado: "x", tirou: "x" }; let para = "", some, abre = () => {};
  const est = () => guarda.ler("avisos:" + para, { visto: 0, lido: 0 }), grava = d => guarda.gravar("avisos:" + para, Object.assign(est(), d));
  const pode = () => "Notification" in window ? Notification.permission : "nao";
  function celular(a) { if (pode() !== "granted" || !document.hidden) return; const o = { body: a.txt, tag: a.id, icon: "icones/cliente-192.png" }; if (navigator.serviceWorker && /^https?:$/.test(location.protocol)) navigator.serviceWorker.ready.then(r => r.showNotification(a.tit, o)).catch(() => {}); else try { new Notification(a.tit, o) } catch (e) {} }
  function mostra(a, n) {
    let d = $("#aviso"); if (d) d.remove(); d = document.createElement("div"); d.id = "aviso"; d.setAttribute("role", "status");
    d.innerHTML = '<button class="corpo"><span class="bol">' + ico(ICO[a.tipo] || "bell", 21) + '</span><span class="n"><b>' + esc(a.tit) + "</b><small>" + esc(a.txt) + (n > 1 ? " E mais " + (n - 1) + "." : "") + '</small></span></button><button class="fx" aria-label="Fechar aviso">' + ico("x", 19) + "</button>";
    d.querySelector(".corpo").onclick = () => { d.remove(); abre(a) }; d.querySelector(".fx").onclick = () => d.remove(); document.body.appendChild(d); clearTimeout(some); some = setTimeout(() => d.remove(), 9000); toca(); if (navigator.vibrate) navigator.vibrate([150, 80, 150]);
  }
  /* chamada a cada repintura: mostra só o que ainda não foi mostrado neste aparelho */
  function confere(quem, aoAbrir) {
    para = quem; abre = aoAbrir; const l = api.avisos(para), e = est(), nv = l.filter(a => a.em > e.visto); if (nv.length) { grava({ visto: nv[0].em }); mostra(nv[0], nv.length); celular(nv[0]) }
    const c = l.filter(a => a.em > e.lido).length, s = $("#sino i"); if (s) { s.hidden = !c; s.textContent = c > 9 ? "9+" : c }
  }
  const ha = t => { const m = Math.floor((Date.now() - t) / 6e4); return m < 1 ? "agora" : m < 60 ? "há " + m + " min" : t >= api.inicioDia(Date.now()) ? hora(t) : new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) };
  function lista() {
    const l = api.avisos(para), p = pode(), d = $("#aviso"); if (d) d.remove();
    abrir('<h2>Avisos</h2><div class="toggle caixa"><span class="n"><b>Avisos no celular</b><small>' + ({ granted: "Ligados neste aparelho", denied: "Bloqueados. Libere nas permissões do navegador", default: "Aparecem mesmo com outra tela aberta" }[p] || "Este navegador só avisa com o app na tela. No iPhone, coloque o app na tela inicial") + "</small></span>" + (p === "default" ? '<button class="mini" id="avLiga">Ligar</button>' : "") + "</div>" + (l.map(a => '<button class="linha toca" data-i="' + a.id + '"><span class="bol">' + ico(ICO[a.tipo] || "bell", 20) + '</span><span class="n"><b>' + esc(a.tit) + "</b><small>" + esc(a.txt) + '</small></span><span class="dir"><small>' + ha(a.em) + "</small></span></button>").join("") || '<p class="sub centro" style="padding:26px 0">Nenhum aviso por enquanto.</p>'), "Avisos");
    if (l.length) grava({ lido: l[0].em }); const s = $("#sino i"); if (s) s.hidden = true;
    if ($("#avLiga")) $("#avLiga").onclick = () => Promise.resolve(Notification.requestPermission()).then(r => { lista(); toast(r === "granted" ? "Avisos ligados." : "O navegador não liberou os avisos.") });
    $$("#folha [data-i]").forEach(x => x.onclick = () => { const a = l.find(y => y.id === x.dataset.i); fechar(); abre(a) });
  }
  return { confere, lista };
})();
ACOES.avisos = () => Avisos.lista();

/* ---------- barra líquida ---------- */
let ABAS = [], bx = null, balvo = null, bid = 0, bl = 0;
function montaBarra(abas) { ABAS = abas; $("#barra").innerHTML = '<span id="bola" aria-hidden="true"></span><svg id="ondaSvg" preserveAspectRatio="none" aria-hidden="true"><path id="onda"/></svg><div>' + abas.map(a => '<button data-a="ir" data-v="' + a.id + '">' + ico(a.ico, 25) + "<span>" + a.nome + '</span><i class="badge" hidden></i></button>').join("") + "</div>" }
function pintaBarra() { ABAS.forEach(a => { const b = $('#barra [data-v="' + a.id + '"]'), n = a.conta ? a.conta() : 0, g = b.querySelector(".badge"), on = (ABAS.some(x => x.id === tela) ? tela : inicio) === a.id; b.classList.toggle("on", on); on ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); g.hidden = !n; g.textContent = n }); moveBarra() }
const onda = x => "M-90 22H" + (x - 58) + "C" + (x - 34) + " 22 " + (x - 36) + " 60 " + x + " 60S" + (x + 34) + " 22 " + (x + 58) + " 22H" + (bl + 90) + "V140H-90Z";
function desenha(x, y, px) { $("#onda").setAttribute("d", onda(x)); $("#bola").style.transform = "translate(" + (px - 26) + "px," + y + "px)" }
function moveBarra(ja) {
  const n = $("#barra"); if (!n) return; const b = n.querySelector("button.on"); if (!b || !n.offsetWidth) return;
  const novoL = n.offsetWidth, rc = b.getBoundingClientRect(), x = rc.left + rc.width / 2, icone = () => { $("#bola").innerHTML = b.querySelector("svg").outerHTML };
  if (balvo === x && bl === novoL && !ja) return;
  bl = novoL; $("#ondaSvg").setAttribute("viewBox", "0 0 " + bl + " 100"); balvo = x; const id = ++bid;
  if (bx === null || ja || matchMedia("(prefers-reduced-motion: reduce)").matches) { bx = x; icone(); return desenha(x, 0, x) }
  const de = bx, t0 = performance.now(), T = 560; let trocou = false;
  const sua = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, salta = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
  (function q(agora) {
    if (id !== bid) return; const t = Math.min(1, Math.max(0, (agora - t0) / T)); bx = de + (x - de) * sua(Math.min(1, t / .8));
    if (t >= .45 && !trocou) { trocou = true; icone() }
    desenha(bx, t < .38 ? 76 * Math.pow(t / .38, 2) : t < .45 ? 76 : 76 * (1 - salta((t - .45) / .55)), t < .42 ? de : bx);
    if (t < 1) requestAnimationFrame(q); else bx = x;
  })(t0);
}
addEventListener("resize", () => moveBarra(true));

/* ---------- instalar na tela inicial (veio do cardápio do Luau) ---------- */
let convite = null, instalou = false;
const semInstalar = () => emQuadro || instalou || !/^https?:$/.test(location.protocol) || matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); convite = e });
addEventListener("appinstalled", () => { instalou = true; convite = null; pintaTudo() });
/* convite para instalar, como no Luau: só no celular, depois de 45 segundos de uso, sem sacola nem pedido aberto, até 3 vezes e com 14 dias entre elas */
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
function convidaInstalar(livre) {
  setInterval(() => {
    const g = guarda.ler("convite", { n: 0, em: 0 }); if ($("#convida") || !(convite || IOS) || semInstalar() || !matchMedia("(pointer:coarse)").matches || g.n >= 3 || Date.now() - g.em < 14 * 864e5 || performance.now() < 45e3 || aberta() || !livre()) return;
    guarda.gravar("convite", { n: g.n + 1, em: Date.now() }); const d = document.createElement("div"); d.id = "convida"; d.innerHTML = '<img src="icones/cliente.svg" alt=""><span class="n"><b>Tenha o app na tela inicial</b><small>Na próxima vez, é só tocar no ícone</small></span><button class="mini">Instalar</button><button class="fx" aria-label="Fechar">' + ico("x", 20) + "</button>";
    d.querySelector(".mini").onclick = () => { d.remove(); ACOES.instalar() }; d.querySelector(".fx").onclick = () => d.remove(); document.body.appendChild(d);
  }, 3000);
}
const linhaInstalar = () => semInstalar() ? "" : '<button class="lnk" data-a="instalar">Colocar este app na tela inicial</button>';
ACOES.instalar = () => {
  if (convite) { const c = convite; convite = null; c.prompt(); return }
  const ios = IOS, dentro = /Instagram|FBAN|FBAV/.test(navigator.userAgent);
  abrir("<h2>Colocar na tela inicial</h2><p class=\"sub\">" + (dentro ? "Aqui dentro do Instagram ou do Facebook não dá. Abra este link no " + (ios ? "Safari" : "Chrome") + " e tente de novo." : ios ? "Toque em Compartilhar e depois em Adicionar à Tela de Início." : "Abra o menu do navegador, nos três pontinhos, e toque em Instalar app ou Adicionar à tela inicial.") + '</p><button class="btn" data-a="fechar">Entendi</button>', "Colocar na tela inicial");
};

/* ---------- partida ---------- */
function comeca(primeira, pinta, abas) {
  if (emQuadro) document.documentElement.classList.add("quadro");
  inicio = primeira; pintar = pinta; montaBarra(abas); mostra(primeira); api.ouvir(() => pintaTudo());
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => {});
}
