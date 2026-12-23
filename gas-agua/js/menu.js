/* Menu de apresentação: os três apps lado a lado no computador, três cartões no celular */
(function () {
  $("#cena").innerHTML = CENA; $$("[data-ico]").forEach(e => e.innerHTML = ico(e.dataset.ico, 26));
  const larga = matchMedia("(min-width:1000px)");
  function monta() { $$(".quadro-app").forEach(q => { if (larga.matches && !q.querySelector("iframe")) { const f = document.createElement("iframe"); f.src = q.dataset.src; f.title = q.dataset.nome; f.allow = "autoplay"; q.appendChild(f) } }); mede() }
  function mede() { if (!larga.matches) return; const q = $(".quadro-app"), k = q.clientWidth / 390; $$(".quadro-app iframe").forEach(f => { f.style.transform = "scale(" + k + ")"; f.style.height = q.clientHeight / k + "px" }) }
  larga.addEventListener("change", monta); addEventListener("resize", mede); monta();
  $("#recomecar").onclick = () => { api.recomecar(); $$("iframe").forEach(f => f.src = f.src); const b = $("#recomecar"); b.textContent = "Pronto, começou do zero"; setTimeout(() => b.textContent = "Recomeçar demonstração", 2200) };
})();
