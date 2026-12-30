/* Peças comuns às duas visões: textos, datas, avisos, desfazer e desenho da tela. */
const R = Regras;
let E = null;
const $ = (q, r) => (r || document).querySelector(q);
const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ic = (n, k) => '<svg class="i ' + (k || "") + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICO[n] || "") + "</svg>";
const rs = n => "R$ " + Number(n || 0).toLocaleString("pt-BR", Math.round(n * 100) % 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });
const preco = s => (s.ap ? "a partir de " : "") + rs(s.preco);
const tempo = m => m < 60 ? m + " min" : Math.floor(m / 60) + "h" + (m % 60 ? String(m % 60).padStart(2, "0") : "");
const pl = (n, a, b) => n + " " + (n === 1 ? a : b);
const SEM = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"], MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const hoje = () => Relogio.hoje(), agora = () => Relogio.agora();
const diaCurto = d => { const n = R.entre(hoje(), d), x = R.data(d); return n === 0 ? "hoje" : n === 1 ? "amanhã" : n === -1 ? "ontem" : SEM[x.getDay()].slice(0, 3) + ", " + x.getDate() + " " + MES[x.getMonth()].slice(0, 3) };
const diaLongo = d => { const n = R.entre(hoje(), d), x = R.data(d), t = SEM[x.getDay()] + ", " + x.getDate() + " de " + MES[x.getMonth()]; return n === 0 ? "hoje, " + t : n === 1 ? "amanhã, " + t : t };
const Ma = t => t.charAt(0).toUpperCase() + t.slice(1);
const pri = n => String(n).split(" ")[0];
const cliente = id => E.clientes.find(c => c.id === id) || { id: "", nome: "Cliente", tel: "" };
const ag = id => E.ags.find(a => a.id === id);
const nomes = a => a.itens.map(i => i.nome).join(" + ");
const novoId = p => p + (E.seq++);
const sig = n => { const p = String(n).trim().split(/\s+/); return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase() };
const TOM = ["#7A5C46", "#4E6B62", "#5B6478", "#80604F", "#5E6E52", "#6D5A6B"];
const ava = (n, k, f) => f ? '<img class="av ' + (k || "") + '" src="' + esc(f) + '" alt="">' : '<span class="av ' + (k || "") + '" style="background:' + TOM[[...String(n)].reduce((t, c) => t + c.charCodeAt(0), 0) % TOM.length] + '" aria-hidden="true">' + esc(sig(n)) + "</span>";
const marca = k => E.cfg.logo ? '<img class="marca ' + k + '" src="' + E.cfg.logo + '" alt="">' : '<span class="marca ' + k + '" aria-hidden="true">' + esc(sig(E.cfg.nome)) + "</span>";
const soNum = t => String(t || "").replace(/\D/g, "");
const mascara = t => { const n = soNum(t).slice(0, 11); return n.length < 3 ? n : "(" + n.slice(0, 2) + ") " + (n.length < 8 ? n.slice(2) : n.slice(2, n.length - 4) + "-" + n.slice(-4)) };
const zap = (tel, txt) => "https://wa.me/55" + soNum(tel) + "?text=" + encodeURIComponent(txt);
const textoMsg = (k, o) => E.cfg.msg[k].replace(/\{(\w+)\}/g, (m, c) => c === "salao" ? E.cfg.nome : o[c] != null ? o[c] : m);
const msgConfirma = a => textoMsg("confirmar", { nome: pri(cliente(a.cli).nome), dia: diaCurto(a.dia), hora: R.hm(a.ini), servico: nomes(a) });
const LOGO = '<svg class="rl" viewBox="0 0 500.87 96" role="img" aria-label="Rendelab"><path fill="var(--lv)" d="M0 0H56A28 28 0 0 1 75.600 48H52.800L50.400 42H56A9 9 0 0 0 56 24H24ZM56 56H80L96 96H72Z"/><path fill="currentColor" d="M32.800 68H52.800L64 96H44ZM9.600 80H29.600L36 96H16Z"/><g transform="translate(113.60 -20)"><path fill="currentColor" d="M6.4 100.0V54.7H17.7V59.8H19.4Q20.4 57.0 22.7 55.7Q25.1 54.5 28.2 54.5H33.6V64.7H28.0Q23.6 64.7 20.8 67.0Q17.9 69.4 17.9 74.2V100.0ZM60.5 101.3Q53.8 101.3 48.6 98.4Q43.4 95.5 40.5 90.3Q37.7 85.0 37.7 77.9V76.8Q37.7 69.6 40.5 64.4Q43.3 59.1 48.5 56.3Q53.6 53.4 60.3 53.4Q67.0 53.4 72.0 56.3Q76.9 59.3 79.6 64.6Q82.4 69.8 82.4 76.8V80.7H49.4Q49.6 85.4 52.8 88.3Q56.1 91.2 60.9 91.2Q65.7 91.2 68.0 89.1Q70.3 87.0 71.5 84.5L80.9 89.4Q79.6 91.8 77.2 94.6Q74.8 97.3 70.8 99.3Q66.7 101.3 60.5 101.3ZM49.5 72.1H70.7Q70.3 68.2 67.5 65.8Q64.7 63.4 60.3 63.4Q55.6 63.4 52.8 65.8Q50.1 68.2 49.5 72.1ZM89.9 100.0V54.7H101.2V60.6H102.9Q104.0 58.2 107.0 56.1Q110.0 53.9 116.1 53.9Q121.4 53.9 125.4 56.3Q129.4 58.8 131.6 63.0Q133.8 67.3 133.8 72.9V100.0H122.2V73.9Q122.2 68.7 119.7 66.2Q117.2 63.6 112.5 63.6Q107.2 63.6 104.3 67.1Q101.4 70.7 101.4 77.0V100.0ZM161.7 101.3Q156.3 101.3 151.6 98.6Q146.9 95.9 144.1 90.7Q141.3 85.5 141.3 78.1V76.6Q141.3 69.2 144.1 64.0Q146.9 58.8 151.6 56.1Q156.3 53.4 161.7 53.4Q165.9 53.4 168.6 54.3Q171.4 55.3 173.2 56.8Q174.9 58.2 175.8 59.9H177.5V36.0H189.0V100.0H177.6V94.5H176.0Q174.4 97.1 171.2 99.2Q168.0 101.3 161.7 101.3ZM165.2 91.2Q170.5 91.2 174.1 87.8Q177.6 84.4 177.6 77.8V76.9Q177.6 70.3 174.1 66.9Q170.6 63.4 165.2 63.4Q159.9 63.4 156.3 66.9Q152.8 70.3 152.8 76.9V77.8Q152.8 84.4 156.3 87.8Q159.9 91.2 165.2 91.2ZM219.7 101.3Q212.9 101.3 207.8 98.4Q202.6 95.5 199.7 90.3Q196.8 85.0 196.8 77.9V76.8Q196.8 69.6 199.7 64.4Q202.5 59.1 207.6 56.3Q212.8 53.4 219.5 53.4Q226.2 53.4 231.1 56.3Q236.1 59.3 238.8 64.6Q241.6 69.8 241.6 76.8V80.7H208.5Q208.7 85.4 212.0 88.3Q215.3 91.2 220.1 91.2Q224.9 91.2 227.2 89.1Q229.5 87.0 230.7 84.5L240.1 89.4Q238.8 91.8 236.4 94.6Q234.0 97.3 229.9 99.3Q225.9 101.3 219.7 101.3ZM208.6 72.1H229.9Q229.5 68.2 226.7 65.8Q223.9 63.4 219.4 63.4Q214.8 63.4 212.0 65.8Q209.3 68.2 208.6 72.1Z"/><path fill="currentColor" d="M250.2 100.0V36.0H257.5V100.0ZM283.6 101.3Q278.9 101.3 275.1 99.6Q271.3 98.0 269.1 94.9Q266.9 91.8 266.9 87.3Q266.9 82.7 269.1 79.7Q271.3 76.8 275.1 75.3Q278.9 73.8 283.7 73.8H298.8V70.5Q298.8 65.7 296.0 63.0Q293.2 60.2 287.7 60.2Q282.3 60.2 279.3 62.8Q276.3 65.4 275.2 69.8L268.4 67.6Q269.5 63.9 271.9 60.8Q274.3 57.8 278.3 55.9Q282.2 54.0 287.8 54.0Q296.4 54.0 301.2 58.4Q305.9 62.9 305.9 70.9V91.1Q305.9 93.9 308.5 93.9H312.6V100.0H306.3Q303.3 100.0 301.4 98.3Q299.6 96.6 299.6 93.8V93.3H298.5Q297.5 95.1 295.8 96.9Q294.1 98.8 291.2 100.0Q288.3 101.3 283.6 101.3ZM284.4 95.1Q290.8 95.1 294.8 91.3Q298.8 87.5 298.8 80.6V79.6H284.0Q279.7 79.6 276.9 81.5Q274.1 83.4 274.1 87.1Q274.1 90.9 277.0 93.0Q279.9 95.1 284.4 95.1ZM344.5 101.3Q337.6 101.3 333.7 98.6Q329.8 96.0 328.0 92.6H326.8V100.0H319.7V36.0H326.9V62.3H328.2Q329.3 60.2 331.3 58.4Q333.3 56.5 336.6 55.2Q339.8 54.0 344.5 54.0Q350.4 54.0 355.2 56.8Q360.0 59.6 362.8 64.8Q365.6 69.9 365.6 77.1V78.2Q365.6 85.4 362.7 90.6Q359.9 95.8 355.1 98.5Q350.3 101.3 344.5 101.3ZM342.6 94.9Q349.5 94.9 353.9 90.4Q358.2 86.0 358.2 78.1V77.2Q358.2 69.3 353.9 64.8Q349.5 60.4 342.6 60.4Q335.7 60.4 331.3 64.8Q326.9 69.3 326.9 77.2V78.1Q326.9 86.0 331.3 90.4Q335.7 94.9 342.6 94.9Z"/></g><rect x="484.87" y="4" width="16" height="16" fill="var(--lv)"/></svg>';
const assina = () => '<a class="fp" href="https://rendelab.com" target="_blank" rel="noopener">Feito pela ' + LOGO + "</a>";

/* ---------- uma visão: desenha, guarda rolagem e foco, escuta toques ---------- */
class Vista {
  constructor(id, tela, acoes) {
    this.raiz = $(id); this.tela = tela; this.acoes = acoes; this.s = { folha: null };
    this.raiz.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (!b || b.disabled) return; const f = this.acoes[b.dataset.a]; if (!f) return; if (b.tagName === "A") setTimeout(() => f(b.dataset, b, e)); else f(b.dataset, b, e) });
    this.raiz.addEventListener("input", e => { const c = e.target.dataset.i; if (c && this.acoes[c]) this.acoes[c](e.target.value, e.target, e) });
    this.raiz.addEventListener("change", e => { const c = e.target.dataset.c; if (c && this.acoes[c]) this.acoes[c](e.target.type === "checkbox" ? e.target.checked : e.target.value, e.target, e) });
    this.raiz.addEventListener("keydown", e => { if (e.key === "Escape" && this.s.folha) this.fecha() });
  }
  fecha() { this.s.folha = null; this.pinta(); const v = this.volta && $(this.volta, this.raiz); if (v) v.focus({ preventScroll: true }) }
  abre(f) { const a = document.activeElement; if (!this.s.folha) this.volta = a && a.id && this.raiz.contains(a) ? "#" + CSS.escape(a.id) : ""; this.s.folha = f; this.novaFolha = true; this.pinta() }
  pinta(topo) {
    if (this.raiz.hidden) return;
    const rol = {}, a = document.activeElement, fo = a && a.id && this.raiz.contains(a) ? [a.id, a.selectionStart, a.selectionEnd] : null;
    this.raiz.querySelectorAll("[data-rol]").forEach(x => rol[x.dataset.rol] = [x.scrollTop, x.scrollLeft]);
    this.raiz.innerHTML = this.tela(this.s);
    this.raiz.querySelectorAll("[data-rol]").forEach(x => { const r = rol[x.dataset.rol]; if (r && !(topo && !x.hasAttribute("data-fixo")) && !(this.novaFolha && x.dataset.rol === "folha")) { x.scrollTop = r[0]; x.scrollLeft = r[1] } });
    const nf = this.novaFolha && $(".folha", this.raiz);
    if (nf) nf.focus({ preventScroll: true });
    else { const f = $(".folha", this.raiz); if (f) f.classList.add("quieta"); if (fo) { const x = document.getElementById(fo[0]); if (x) { x.focus({ preventScroll: true }); try { if (fo[1] != null) x.setSelectionRange(fo[1], fo[2]) } catch (e) { } } } }
    this.novaFolha = false;
    if (this.depois) this.depois();
  }
  /* aviso curto, com ação opcional (quase sempre "Desfazer") */
  aviso(txt, rot, fn) {
    let t = this.raiz.parentNode.querySelector('.to[data-de="' + this.raiz.id + '"]');
    if (!t) { t = document.createElement("div"); t.className = "to"; t.dataset.de = this.raiz.id; t.setAttribute("role", "status"); this.raiz.after(t) }
    t.innerHTML = "<span>" + esc(txt) + "</span>" + (fn ? "<button>" + esc(rot) + "</button>" : ""); t.classList.add("on");
    if (fn) $("button", t).onclick = () => { t.classList.remove("on"); fn() };
    clearTimeout(this.tt); this.tt = setTimeout(() => t.classList.remove("on"), fn ? 8000 : 4200);
  }
}
let VC, VD;
const pintaTudo = () => { VC.pinta(); VD.pinta() };
/* toda mudança passa por aqui: grava, redesenha as duas visões e deixa desfazer */
function muda(v, txt, fn) {
  const antes = JSON.stringify(E); fn(); E.mexeu = true;
  if (!Banco.gravar(E)) { E = JSON.parse(antes); Banco.gravar(E); aplicaCor(); pintaTudo(); v.aviso("Não deu para guardar: o navegador está sem espaço. Tente uma foto menor."); return false }
  pintaTudo();
  if (txt) v.aviso(txt, "Desfazer", () => { E = JSON.parse(antes); Banco.gravar(E); aplicaCor(); if (VD.s.folha && VD.s.folha.ag && !ag(VD.s.folha.ag)) VD.s.folha = null; pintaTudo(); v.aviso("Desfeito.") });
  return true;
}

/* ---------- cor da marca, com leitura garantida no claro e no escuro ---------- */
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = c => "#" + c.map(x => Math.round(x).toString(16).padStart(2, "0")).join("");
const luz = c => { const l = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4) }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2] };
const contr = (a, b) => { const x = luz(a), y = luz(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) };
function aplicaCor() {
  const c = /^#[0-9a-f]{6}$/i.test(E.cfg.cor) ? rgb(E.cfg.cor) : rgb("#1F5868"), ate = (fundo, alvo) => { let x = c, k = 0; while (contr(x, fundo) < 4.8 && k < 40) { k++; x = c.map((v, i) => v + (alvo[i] - v) * k / 40) } return x };
  const l = ate([255, 255, 255], [0, 0, 0]), d = ate([29, 34, 40], [255, 255, 255]), tx = x => contr(x, [255, 255, 255]) >= 4.5 ? "#fff" : "#0b1216", r = document.documentElement.style;
  r.setProperty("--ml", hex(l)); r.setProperty("--md", hex(d)); r.setProperty("--mtl", tx(l)); r.setProperty("--mtd", tx(d));
  if (E.cfg.tema === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.dataset.theme = E.cfg.tema;
  document.title = E.cfg.nome + " · Agendamento";
  const m = $("meta[name=theme-color]"); if (m) m.content = hex(l);
}
/* foto escolhida no aparelho: diminui antes de guardar */
function pegaFoto(lado, fn, erro) {
  const f = $("#arquivo"); f.value = "";
  f.onchange = () => { const a = f.files[0]; if (!a) return; const u = URL.createObjectURL(a), im = new Image(); im.onload = () => { const k = Math.min(1, lado / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.max(1, im.width * k); c.height = Math.max(1, im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); fn(c.toDataURL("image/webp", .78)) }; im.onerror = () => { URL.revokeObjectURL(u); erro("Não consegui abrir essa foto. Tente outra, em JPG ou PNG.") }; im.src = u };
  f.click();
}
const baixa = (nome, txt, tipo) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: tipo })); a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) };
const folha = (tit, corpo, pe, op) => '<div class="veu" data-a="fecha"></div><div class="folha ' + ((op && op.k) || "") + '" role="dialog" aria-modal="true" aria-label="' + esc(tit) + '" tabindex="-1"><header><h2>' + esc(tit) + '</h2><button class="bt x k" data-a="fecha" aria-label="Fechar">' + ic("x") + '</button></header><div class="cp" data-rol="folha">' + corpo + "</div>" + (pe ? "<footer>" + pe + "</footer>" : "") + "</div>";
