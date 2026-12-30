/* Liga tudo: lê o que está guardado, aplica o link e desenha. */
const URLP = new URLSearchParams(location.search), VISTA = ["cliente", "dono"].includes(URLP.get("vista")) ? URLP.get("vista") : "";
function carrega() {
  const g = Banco.ler(); let e = null;
  try { if (g && g.v === VERSAO && g.cfg && g.ags) e = g.dia === Relogio.hoje() && g.mexeu ? g : exemplo(g) } catch (x) { e = null }
  E = e || exemplo(); Relogio.acerta(E.modo);
  const n = (URLP.get("nome") || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 40), c = (URLP.get("cor") || "").replace("#", ""), s = URLP.get("sozinha");
  if (n) E.cfg.nome = n; if (/^[0-9a-f]{6}$/i.test(c)) E.cfg.cor = "#" + c; if (s) E.cfg.sozinha = E.equipe.some(p => p.id === s && p.ativo) ? s : s === "1" ? "jes" : "";
  if (E.cfg.sozinha && !E.equipe.some(p => p.id === E.cfg.sozinha && p.ativo)) E.cfg.sozinha = "";
  Banco.gravar(E);
}
const largo = () => innerWidth >= 1180;
let MODO = "";
function modo(m) {
  if (VISTA) m = VISTA; else if (m === "lado" && !largo()) m = "cliente";
  MODO = m; document.body.className = "m-" + m + (VISTA ? " so-" + VISTA : "");
  $("#cx-c").hidden = m === "dono"; $("#cx-d").hidden = m === "cliente"; $("#cli").hidden = m === "dono"; $("#dono").hidden = m === "cliente"; $("#demo").hidden = !!VISTA;
  document.querySelectorAll("#demo [data-m]").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m)); pintaTudo();
}
VC = new Vista("#cli", telaCliente, AC); VD = new Vista("#dono", telaDono, AD);
VC.s.tela = "inicio"; VD.s.tela = "hoje";
VC.depois = () => { const d = $(".dias", VC.raiz), b = d && $('[aria-pressed="true"]', d); if (b && !d.dataset.ok) { d.dataset.ok = 1; if (b.offsetLeft < d.scrollLeft || b.offsetLeft > d.scrollLeft + d.clientWidth - 70) d.scrollLeft = b.offsetLeft - 90 } };
carrega(); limpaFluxo(VC.s); aplicaCor();
document.querySelectorAll("#demo [data-m]").forEach(b => b.onclick = () => modo(b.dataset.m));
$("#tema").onclick = () => { const esc1 = E.cfg.tema === "dark" || (E.cfg.tema === "auto" && matchMedia("(prefers-color-scheme:dark)").matches); E.cfg.tema = esc1 ? "light" : "dark"; Banco.gravar(E); aplicaCor(); pintaTudo() };
modo(largo() ? "lado" : "cliente");
let lg = largo(); addEventListener("resize", () => { if (largo() !== lg) { lg = largo(); modo(lg ? "lado" : MODO === "lado" ? "cliente" : MODO) } });
/* outra aba aberta com o mesmo app: acompanha */
addEventListener("storage", e => { if (e.key && e.newValue) { const g = Banco.ler(); if (g && g.v === VERSAO) { E = g; Relogio.acerta(E.modo); aplicaCor(); if (!VC.s.folha) VC.pinta(); if (!VD.s.folha) VD.pinta() } } });
/* o tempo passa: a cada minuto atualiza, sem mexer em quem está digitando */
setInterval(() => { const a = document.activeElement; if (!VC.s.folha && !VD.s.folha && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) && !document.hidden) { if (E.dia !== Relogio.hoje()) carrega(); pintaTudo() } }, 60000);
/* instalar no celular só funciona publicado; aberto com dois cliques, segue sem isso */
if (/^https?:$/.test(location.protocol)) { const l = document.createElement("link"); l.rel = "manifest"; l.href = "manifest.webmanifest"; document.head.append(l); if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { }) }
