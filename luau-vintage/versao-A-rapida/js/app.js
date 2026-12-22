/* ==========================================================================
   APLICACAO DA VERSAO A · CARDAPIO RAPIDO + PAINEL DO DONO
   Sem reservas. 100% localStorage com atualizacao imediata entre telas/abas.
   ========================================================================== */

(function () {
  const CFG = window.LUAU_CONFIG;
  const ST = window.LUAU_STORE;

  let state = ST.loadState();
  let cart = {}; // { itemId: qty }
  let currentMode = "client"; // "client" | "admin"
  let clientTab = "menu";     // "menu" | "orders"
  let adminTab = "orders";    // "orders" | "menu" | "qr"
  let adminFilter = "active"; // "active" | "all"
  let adminUnlocked = false;
  let activeCat = CFG.categories[0].id;
  let searchQuery = "";
  let mesaCode = resolveInitialMesa();
  let toastTimer = null;

  const $ = function (sel) { return document.querySelector(sel); };

  function resolveInitialMesa() {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("mesa");
    if (fromUrl && /^[A-Za-z0-9_-]{1,12}$/.test(fromUrl.trim())) {
      const clean = fromUrl.trim().toUpperCase();
      ST.setPref("mesa", clean);
      return clean;
    }
    return ST.getPref("mesa", "A3");
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("is-open");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("is-open");
    }, 2400);
  }

  function openSheet(title, contentBuilder) {
    $("#sheetTitle").textContent = title;
    const body = $("#sheetBody");
    body.innerHTML = "";
    contentBuilder(body);
    $("#sheetBackdrop").classList.add("is-open");
  }

  function closeSheet() {
    $("#sheetBackdrop").classList.remove("is-open");
  }

  function saveAndRender() {
    ST.saveState(state);
    renderAll();
  }

  function findMenuItem(id) {
    return state.menu.find(function (item) { return item.id === id; }) || null;
  }

  function getCartStats() {
    let count = 0;
    let total = 0;
    Object.keys(cart).forEach(function (id) {
      const qty = cart[id];
      const item = findMenuItem(id);
      if (item && !item.soldOut && qty > 0) {
        count += qty;
        total += item.price * qty;
      }
    });
    return { count: count, total: total };
  }

  function pruneSoldOutFromCart() {
    let removed = false;
    Object.keys(cart).forEach(function (id) {
      const item = findMenuItem(id);
      if (!item || item.soldOut) {
        delete cart[id];
        removed = true;
      }
    });
    return removed;
  }

  /* ==================== CABECALHO E MODO ==================== */

  function renderHeader() {
    $("#mesaLabel").textContent = ST.formatMesa(mesaCode);
    $("#switchClientBtn").classList.toggle("is-active", currentMode === "client");
    $("#switchAdminBtn").classList.toggle("is-active", currentMode === "admin");

    $("#clientRoot").classList.toggle("is-active", currentMode === "client");
    $("#adminRoot").classList.toggle("is-active", currentMode === "admin");
  }

  function openMesaPicker() {
    openSheet("Onde você está sentado?", function (body) {
      const p = document.createElement("p");
      p.style.cssText = "font-size:14px;color:var(--text-muted);margin-bottom:12px;";
      p.textContent = "Escolha sua mesa ou digite o número da cadeira na areia.";
      body.appendChild(p);

      const grid = document.createElement("div");
      grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:8px;";
      CFG.mesasPreset.forEach(function (m) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "pay-option" + (mesaCode === m.id ? " is-selected" : "");
        b.textContent = m.label;
        b.onclick = function () {
          mesaCode = m.id;
          ST.setPref("mesa", mesaCode);
          closeSheet();
          renderHeader();
          showToast("Mesa definida: " + m.label);
        };
        grid.appendChild(b);
      });
      body.appendChild(grid);

      const field = document.createElement("div");
      field.className = "field";
      field.innerHTML = '<label for="customMesaInput">Ou digite outro código (ex.: C4, Guarda-sol 2)</label>' +
        '<input id="customMesaInput" maxlength="12" placeholder="Ex.: C4">';
      body.appendChild(field);

      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "btn btn-primary";
      saveBtn.style.marginTop = "12px";
      saveBtn.textContent = "Usar este código";
      saveBtn.onclick = function () {
        const val = $("#customMesaInput").value.trim().toUpperCase();
        if (!val) return;
        mesaCode = val;
        ST.setPref("mesa", mesaCode);
        closeSheet();
        renderHeader();
        showToast("Local atualizado: " + ST.formatMesa(mesaCode));
      };
      body.appendChild(saveBtn);
    });
  }

  /* ==================== CARDAPIO RAPIDO ==================== */

  function renderClientTabs() {
    const myIds = ST.getMyOrderIds();
    const myActive = state.orders.filter(function (o) {
      return myIds.indexOf(o.id) !== -1 && o.status < 3;
    });
    $("#tabMenuBtn").classList.toggle("is-active", clientTab === "menu");
    $("#tabOrdersBtn").classList.toggle("is-active", clientTab === "orders");
    $("#ordersBadge").textContent = String(myActive.length);
    $("#ordersBadge").style.display = myActive.length > 0 ? "inline-grid" : "none";

    $("#clientMenuView").classList.toggle("is-active", clientTab === "menu");
    $("#clientOrdersView").classList.toggle("is-active", clientTab === "orders");
  }

  function renderCategoryPills() {
    const wrap = $("#catPills");
    wrap.innerHTML = "";
    CFG.categories.forEach(function (cat) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-pill" + (activeCat === cat.id ? " is-active" : "");
      btn.textContent = cat.name;
      btn.onclick = function () {
        activeCat = cat.id;
        renderCategoryPills();
        const target = document.getElementById("cat-" + cat.id);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      };
      wrap.appendChild(btn);
    });
  }

  function renderMenuList() {
    const container = $("#menuContainer");
    container.innerHTML = "";
    const q = searchQuery.trim().toLowerCase();
    let totalShown = 0;

    CFG.categories.forEach(function (cat) {
      const items = state.menu.filter(function (it) {
        if (it.cat !== cat.id) return false;
        if (!q) return true;
        return it.name.toLowerCase().indexOf(q) !== -1 || (it.desc || "").toLowerCase().indexOf(q) !== -1;
      });
      if (!items.length) return;
      totalShown += items.length;

      const sec = document.createElement("section");
      sec.className = "menu-section";
      sec.id = "cat-" + cat.id;

      const head = document.createElement("div");
      head.className = "menu-section-head";
      const h3 = document.createElement("h3");
      h3.className = "menu-section-title";
      h3.textContent = cat.name;
      head.appendChild(h3);
      if (cat.subtitle) {
        const sub = document.createElement("p");
        sub.className = "menu-section-sub";
        sub.textContent = cat.subtitle;
        head.appendChild(sub);
      }
      sec.appendChild(head);

      const list = document.createElement("div");
      list.className = "menu-list";

      items.forEach(function (it) {
        const qty = cart[it.id] || 0;
        const row = document.createElement("div");
        row.className = "menu-row" + (it.soldOut ? " is-soldout" : "");
        row.setAttribute("data-item-id", it.id);

        const info = document.createElement("div");
        info.className = "menu-row-info";

        const nameLine = document.createElement("div");
        nameLine.className = "menu-row-name";
        nameLine.textContent = it.name;
        info.appendChild(nameLine);

        if (it.desc) {
          const desc = document.createElement("div");
          desc.className = "menu-row-desc";
          desc.textContent = it.desc;
          info.appendChild(desc);
        }

        const price = document.createElement("div");
        price.className = "menu-row-price";
        price.textContent = ST.formatMoney(it.price);
        info.appendChild(price);
        row.appendChild(info);

        const controls = document.createElement("div");
        controls.className = "row-stepper";

        if (it.soldOut) {
          const outTag = document.createElement("span");
          outTag.className = "badge badge-soldout";
          outTag.textContent = "Esgotado";
          controls.appendChild(outTag);
        } else {
          if (qty > 0) {
            const subBtn = document.createElement("button");
            subBtn.type = "button";
            subBtn.className = "qty-btn qty-btn-sub";
            subBtn.setAttribute("aria-label", "Remover uma unidade de " + it.name);
            subBtn.textContent = "−";
            subBtn.onclick = function () {
              cart[it.id] = qty - 1;
              if (cart[it.id] <= 0) delete cart[it.id];
              renderMenuList();
              renderBagBar();
            };
            controls.appendChild(subBtn);

            const qSpan = document.createElement("span");
            qSpan.className = "qty-val";
            qSpan.textContent = String(qty);
            controls.appendChild(qSpan);
          }

          const addBtn = document.createElement("button");
          addBtn.type = "button";
          addBtn.className = "qty-btn qty-btn-add";
          addBtn.setAttribute("aria-label", "Adicionar " + it.name);
          addBtn.textContent = "+";
          addBtn.onclick = function () {
            cart[it.id] = (cart[it.id] || 0) + 1;
            renderMenuList();
            renderBagBar();
          };
          controls.appendChild(addBtn);
        }

        row.appendChild(controls);
        list.appendChild(row);
      });

      sec.appendChild(list);
      container.appendChild(sec);
    });

    if (totalShown === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML = "<strong>Nada encontrado</strong>Tente outro nome ou limpe a busca.";
      container.appendChild(empty);
    }
  }

  function renderBagBar() {
    pruneSoldOutFromCart();
    const stats = getCartStats();
    const bar = $("#bagBar");
    $("#bagCount").textContent = String(stats.count);
    $("#bagTotal").textContent = ST.formatMoney(stats.total);
    const shouldShow = currentMode === "client" && clientTab === "menu" && stats.count > 0;
    bar.classList.toggle("is-visible", shouldShow);
  }

  /* ==================== FINALIZAR PEDIDO + PIX VISUAL ==================== */

  function openCheckoutSheet() {
    pruneSoldOutFromCart();
    const stats = getCartStats();
    if (stats.count === 0) return;

    let selectedPay = "final"; // "final" | "pix"

    openSheet("Finalizar pedido", function (body) {
      /* Resumo dos itens */
      const list = document.createElement("div");
      list.className = "menu-list";
      Object.keys(cart).forEach(function (id) {
        const qty = cart[id];
        const it = findMenuItem(id);
        if (!it || qty <= 0) return;
        const row = document.createElement("div");
        row.className = "menu-row";
        row.style.padding = "10px 12px";

        const info = document.createElement("div");
        info.className = "menu-row-info";
        const nm = document.createElement("div");
        nm.style.cssText = "font-weight:700;font-size:15px;";
        nm.textContent = qty + "x " + it.name;
        info.appendChild(nm);
        row.appendChild(info);

        const right = document.createElement("div");
        right.style.cssText = "display:flex;align-items:center;gap:10px;font-weight:800;";
        right.textContent = ST.formatMoney(it.price * qty);
        row.appendChild(right);
        list.appendChild(row);
      });
      body.appendChild(list);

      const totRow = document.createElement("div");
      totRow.style.cssText = "display:flex;justify-content:space-between;align-items:center;padding:12px 4px 4px;font-size:18px;font-weight:800;";
      totRow.innerHTML = '<span>Total</span><span style="color:var(--brand-primary)">' + escapeHtml(ST.formatMoney(stats.total)) + "</span>";
      body.appendChild(totRow);

      /* Mesa */
      const mesaField = document.createElement("div");
      mesaField.className = "field";
      const mesaLbl = document.createElement("label");
      mesaLbl.setAttribute("for", "chkMesa");
      mesaLbl.textContent = "Mesa ou cadeira na areia";
      mesaField.appendChild(mesaLbl);
      const mesaSel = document.createElement("select");
      mesaSel.id = "chkMesa";
      let hasCurrent = false;
      CFG.mesasPreset.forEach(function (m) {
        const opt = document.createElement("option");
        opt.value = m.id;
        opt.textContent = m.label;
        if (m.id === mesaCode) {
          opt.selected = true;
          hasCurrent = true;
        }
        mesaSel.appendChild(opt);
      });
      if (!hasCurrent && mesaCode) {
        const opt = document.createElement("option");
        opt.value = mesaCode;
        opt.textContent = ST.formatMesa(mesaCode);
        opt.selected = true;
        mesaSel.insertBefore(opt, mesaSel.firstChild);
      }
      mesaField.appendChild(mesaSel);
      body.appendChild(mesaField);

      /* Nome */
      const nameField = document.createElement("div");
      nameField.className = "field";
      nameField.innerHTML = '<label for="chkName">Seu nome (para chamar na entrega)</label>';
      const nameInput = document.createElement("input");
      nameInput.id = "chkName";
      nameInput.placeholder = "Ex.: Mariana";
      nameInput.maxLength = 40;
      nameInput.value = ST.getPref("customerName", "");
      nameField.appendChild(nameInput);
      body.appendChild(nameField);

      /* Observacao */
      const obsField = document.createElement("div");
      obsField.className = "field";
      obsField.innerHTML = '<label for="chkObs">Observação (opcional)</label>' +
        '<textarea id="chkObs" maxlength="180" placeholder="Ex.: carne bem passada, sem cebola, limão à parte"></textarea>';
      body.appendChild(obsField);

      /* Forma de pagamento */
      const payField = document.createElement("div");
      payField.className = "field";
      const payLbl = document.createElement("label");
      payLbl.textContent = "Pagamento";
      payField.appendChild(payLbl);

      const payWrap = document.createElement("div");
      payWrap.className = "pay-options";
      const optFinal = document.createElement("button");
      optFinal.type = "button";
      optFinal.className = "pay-option is-selected";
      optFinal.textContent = "Pagar no final";
      const optPix = document.createElement("button");
      optPix.type = "button";
      optPix.className = "pay-option";
      optPix.textContent = "Pix (visual demo)";

      optFinal.onclick = function () {
        selectedPay = "final";
        optFinal.classList.add("is-selected");
        optPix.classList.remove("is-selected");
      };
      optPix.onclick = function () {
        selectedPay = "pix";
        optPix.classList.add("is-selected");
        optFinal.classList.remove("is-selected");
      };
      payWrap.appendChild(optFinal);
      payWrap.appendChild(optPix);
      payField.appendChild(payWrap);
      body.appendChild(payField);

      /* Erro inline */
      const errBox = document.createElement("p");
      errBox.style.cssText = "color:var(--status-danger-tx);font-size:13.5px;font-weight:700;margin-top:10px;display:none;";
      body.appendChild(errBox);

      /* Botoes */
      const submitBtn = document.createElement("button");
      submitBtn.type = "button";
      submitBtn.className = "btn btn-primary";
      submitBtn.style.marginTop = "16px";
      submitBtn.textContent = "Enviar pedido · " + ST.formatMoney(stats.total);
      submitBtn.onclick = function () {
        const customerName = nameInput.value.trim();
        if (customerName.length < 2) {
          errBox.textContent = "Digite seu nome para a equipe entregar certinho na mesa.";
          errBox.style.display = "block";
          nameInput.focus();
          return;
        }
        const chosenMesa = mesaSel.value;
        const obs = $("#chkObs").value.trim();
        mesaCode = chosenMesa;
        ST.setPref("mesa", mesaCode);
        ST.setPref("customerName", customerName);

        const items = Object.keys(cart).map(function (id) {
          const it = findMenuItem(id);
          return { id: it.id, name: it.name, qty: cart[id], price: it.price };
        });

        const orderId = "ord_" + Date.now() + "_" + Math.floor(Math.random() * 999);
        const code = String(state.nextCodeNum++);
        const order = {
          id: orderId,
          code: code,
          mesa: chosenMesa,
          customerName: customerName,
          items: items,
          obs: obs,
          total: stats.total,
          status: 0, // 0 Recebido, 1 Em producao, 2 A caminho, 3 Entregue, 4 Cancelado
          payMethod: selectedPay,
          payStatus: "pendente", // "pendente" | "informado" | "confirmado"
          createdAt: new Date().toISOString()
        };

        state.orders.unshift(order);
        ST.pushMyOrderId(orderId);
        cart = {};
        saveAndRender();

        if (selectedPay === "pix") {
          openPixSheet(order);
        } else {
          closeSheet();
          clientTab = "orders";
          renderClientTabs();
          renderClientOrders();
          renderBagBar();
          showToast("Pedido #" + code + " enviado para o Luau!");
        }
      };
      body.appendChild(submitBtn);

      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "btn btn-secondary";
      clearBtn.style.marginTop = "8px";
      clearBtn.textContent = "Limpar sacola";
      clearBtn.onclick = function () {
        cart = {};
        closeSheet();
        renderMenuList();
        renderBagBar();
      };
      body.appendChild(clearBtn);
    });
  }

  function openPixSheet(order) {
    const code = ST.buildDemoPixCode(order.total, "LUAU" + order.code);
    openSheet("Pix demonstrativo · Pedido #" + order.code, function (body) {
      const box = document.createElement("div");
      box.className = "pix-box";

      const notice = document.createElement("div");
      notice.className = "pix-notice";
      notice.textContent = "Apenas visual (modo demonstração). Chave falsa: demo@rendelab.com. Não pague de verdade.";
      box.appendChild(notice);

      const val = document.createElement("div");
      val.style.cssText = "font-size:24px;font-weight:800;color:var(--brand-primary);margin-bottom:10px;";
      val.textContent = ST.formatMoney(order.total);
      box.appendChild(val);

      const qr = document.createElement("div");
      qr.className = "pix-qr-wrap";
      qr.innerHTML = ST.createVisualQrSvg(code);
      box.appendChild(qr);

      const codeBox = document.createElement("div");
      codeBox.className = "pix-code";
      codeBox.textContent = code;
      box.appendChild(codeBox);

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-secondary";
      copyBtn.textContent = "Copiar código Pix demo";
      copyBtn.onclick = function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(function () {
            copyBtn.textContent = "Código copiado";
          }).catch(function () {});
        }
        showToast("Código Pix de demonstração copiado");
      };
      box.appendChild(copyBtn);

      const paidBtn = document.createElement("button");
      paidBtn.type = "button";
      paidBtn.className = "btn btn-sea";
      paidBtn.style.marginTop = "10px";
      paidBtn.textContent = "Simular: Já paguei o Pix";
      paidBtn.onclick = function () {
        const found = state.orders.find(function (o) { return o.id === order.id; });
        if (found) {
          found.payMethod = "pix";
          found.payStatus = "informado";
          saveAndRender();
        }
        closeSheet();
        clientTab = "orders";
        renderClientTabs();
        renderClientOrders();
        showToast("Pix simulado! Confirme no Painel do dono.");
      };
      box.appendChild(paidBtn);

      const laterBtn = document.createElement("button");
      laterBtn.type = "button";
      laterBtn.className = "btn btn-secondary";
      laterBtn.style.marginTop = "8px";
      laterBtn.textContent = "Acompanhar pedido agora";
      laterBtn.onclick = function () {
        closeSheet();
        clientTab = "orders";
        renderClientTabs();
        renderClientOrders();
      };
      box.appendChild(laterBtn);

      body.appendChild(box);
    });
  }

  /* ==================== ACOMPANHAMENTO DO CLIENTE ==================== */

  function buildOrderSteps(status) {
    const labels = ["Recebido", "Em produção", "A caminho", "Entregue"];
    const bar = document.createElement("div");
    bar.className = "steps-bar";
    labels.forEach(function (lbl, idx) {
      const cell = document.createElement("div");
      let cls = "step-cell";
      if (status < 4) {
        if (idx < status) cls += " is-done";
        else if (idx === status) cls += " is-current";
      }
      cell.className = cls;
      const line = document.createElement("i");
      cell.appendChild(line);
      cell.appendChild(document.createTextNode(lbl));
      bar.appendChild(cell);
    });
    return bar;
  }

  function formatTime(iso) {
    try {
      const d = new Date(iso);
      return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    } catch (e) {
      return "";
    }
  }

  function renderClientOrders() {
    const wrap = $("#ordersContainer");
    wrap.innerHTML = "";
    const myIds = ST.getMyOrderIds();
    const list = state.orders.filter(function (o) { return myIds.indexOf(o.id) !== -1; });

    if (!list.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML = "<strong>Você ainda não fez nenhum pedido</strong>Volte ao cardápio, toque em + nos itens e finalize em poucos toques.";
      const back = document.createElement("button");
      back.type = "button";
      back.className = "btn btn-primary btn-sm";
      back.style.marginTop = "12px";
      back.textContent = "Ir para o cardápio";
      back.onclick = function () {
        clientTab = "menu";
        renderClientTabs();
        renderBagBar();
      };
      empty.appendChild(back);
      wrap.appendChild(empty);
      return;
    }

    list.forEach(function (o) {
      const card = document.createElement("article");
      card.className = "order-card" + (o.status === 0 ? " is-new" : "");

      const top = document.createElement("div");
      top.className = "order-top";

      const left = document.createElement("div");
      const title = document.createElement("div");
      title.className = "order-title";
      title.textContent = "Pedido #" + o.code + " · " + o.customerName;
      const meta = document.createElement("div");
      meta.className = "order-meta";
      meta.textContent = ST.formatMesa(o.mesa) + " · " + formatTime(o.createdAt) + " · " + ST.formatMoney(o.total);
      left.appendChild(title);
      left.appendChild(meta);
      top.appendChild(left);

      const stBadge = document.createElement("span");
      stBadge.className = "badge badge-s" + o.status;
      stBadge.textContent = CFG.statusLabelsDisplay[o.status] || "Recebido";
      top.appendChild(stBadge);
      card.appendChild(top);

      if (o.status < 4) {
        card.appendChild(buildOrderSteps(o.status));
      }

      const ul = document.createElement("ul");
      ul.className = "order-items";
      o.items.forEach(function (it) {
        const li = document.createElement("li");
        const s1 = document.createElement("span");
        s1.textContent = it.qty + "x " + it.name;
        const s2 = document.createElement("strong");
        s2.textContent = ST.formatMoney(it.price * it.qty);
        li.appendChild(s1);
        li.appendChild(s2);
        ul.appendChild(li);
      });
      card.appendChild(ul);

      if (o.obs) {
        const obs = document.createElement("div");
        obs.className = "order-obs";
        obs.textContent = "Obs.: " + o.obs;
        card.appendChild(obs);
      }

      const foot = document.createElement("div");
      foot.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;";
      const payBadge = document.createElement("span");
      if (o.payStatus === "confirmado") {
        payBadge.className = "badge badge-pay-ok";
        payBadge.textContent = "Pix confirmado";
      } else if (o.payStatus === "informado") {
        payBadge.className = "badge badge-pay-pix";
        payBadge.textContent = "Pix informado (aguardando painel)";
      } else {
        payBadge.className = "badge badge-pay-end";
        payBadge.textContent = "Paga no final";
      }
      foot.appendChild(payBadge);

      if (o.payStatus === "pendente" && o.status < 4) {
        const pixBtn = document.createElement("button");
        pixBtn.type = "button";
        pixBtn.className = "btn btn-sea btn-sm";
        pixBtn.textContent = "Pagar com Pix (demo)";
        pixBtn.onclick = function () { openPixSheet(o); };
        foot.appendChild(pixBtn);
      }
      card.appendChild(foot);
      wrap.appendChild(card);
    });
  }

  /* ==================== PAINEL DO DONO ==================== */

  function requestAdminAccess() {
    if (adminUnlocked) {
      currentMode = "admin";
      renderAll();
      return;
    }
    openSheet("Acesso ao Painel do dono", function (body) {
      const p = document.createElement("p");
      p.style.cssText = "font-size:14.5px;color:var(--text-muted);margin-bottom:10px;";
      p.textContent = "Digite o PIN de demonstração (1234) para acompanhar pedidos e gerenciar esgotados.";
      body.appendChild(p);

      const field = document.createElement("div");
      field.className = "field";
      field.innerHTML = '<label for="adminPinInput">PIN do dono</label>' +
        '<input id="adminPinInput" type="password" inputmode="numeric" maxlength="8" placeholder="1234">';
      body.appendChild(field);

      const err = document.createElement("p");
      err.style.cssText = "color:var(--status-danger-tx);font-size:13.5px;font-weight:700;margin-top:8px;display:none;";
      body.appendChild(err);

      function tryUnlock(pinVal) {
        if (pinVal === CFG.demoPin) {
          adminUnlocked = true;
          currentMode = "admin";
          closeSheet();
          renderAll();
          showToast("Painel do dono aberto");
        } else {
          err.textContent = "PIN incorreto. Na demonstração use 1234.";
          err.style.display = "block";
        }
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-primary";
      btn.style.marginTop = "14px";
      btn.textContent = "Entrar no painel";
      btn.onclick = function () { tryUnlock($("#adminPinInput").value.trim()); };
      body.appendChild(btn);

      const quickBtn = document.createElement("button");
      quickBtn.type = "button";
      quickBtn.className = "btn btn-secondary";
      quickBtn.style.marginTop = "8px";
      quickBtn.textContent = "Entrar rápido (PIN 1234)";
      quickBtn.onclick = function () { tryUnlock(CFG.demoPin); };
      body.appendChild(quickBtn);

      setTimeout(function () {
        const inp = $("#adminPinInput");
        if (inp) {
          inp.focus();
          inp.onkeydown = function (e) {
            if (e.key === "Enter") tryUnlock(inp.value.trim());
          };
        }
      }, 40);
    });
  }

  function renderAdmin() {
    if (currentMode !== "admin") return;

    const activeOrders = state.orders.filter(function (o) { return o.status < 3; });
    const doneOrders = state.orders.filter(function (o) { return o.status === 3; });
    const totalSales = state.orders
      .filter(function (o) { return o.status < 4; })
      .reduce(function (acc, o) { return acc + Number(o.total || 0); }, 0);

    $("#kpiOpen").textContent = String(activeOrders.length);
    $("#kpiDone").textContent = String(doneOrders.length);
    $("#kpiTotal").textContent = ST.formatMoney(totalSales);

    document.querySelectorAll("[data-admin-tab]").forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-admin-tab") === adminTab);
    });

    $("#adminOrdersPane").classList.toggle("is-active", adminTab === "orders");
    $("#adminMenuPane").classList.toggle("is-active", adminTab === "menu");
    $("#adminQrPane").classList.toggle("is-active", adminTab === "qr");

    if (adminTab === "orders") renderAdminOrders();
    if (adminTab === "menu") renderAdminMenu();
    if (adminTab === "qr") renderAdminQrs();
  }

  function renderAdminOrders() {
    const listWrap = $("#adminOrdersList");
    listWrap.innerHTML = "";

    const filtered = state.orders.filter(function (o) {
      return adminFilter === "active" ? o.status < 3 : true;
    });

    $("#filterActiveBtn").classList.toggle("is-active", adminFilter === "active");
    $("#filterAllBtn").classList.toggle("is-active", adminFilter === "all");

    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML = "<strong>Nenhum pedido nesta fila</strong>Faça um pedido na aba Cliente e ele aparece aqui na hora.";
      listWrap.appendChild(empty);
      return;
    }

    filtered.forEach(function (o) {
      const card = document.createElement("article");
      card.className = "order-card" + (o.status === 0 ? " is-new" : "");

      const top = document.createElement("div");
      top.className = "order-top";

      const left = document.createElement("div");
      const title = document.createElement("div");
      title.className = "order-title";
      title.textContent = ST.formatMesa(o.mesa) + " · " + o.customerName;
      const meta = document.createElement("div");
      meta.className = "order-meta";
      meta.textContent = "Pedido #" + o.code + " · " + formatTime(o.createdAt) + " · " + ST.formatMoney(o.total);
      left.appendChild(title);
      left.appendChild(meta);
      top.appendChild(left);

      const stBadge = document.createElement("span");
      stBadge.className = "badge badge-s" + o.status;
      stBadge.textContent = CFG.statusLabelsDisplay[o.status];
      top.appendChild(stBadge);
      card.appendChild(top);

      const ul = document.createElement("ul");
      ul.className = "order-items";
      o.items.forEach(function (it) {
        const li = document.createElement("li");
        const s1 = document.createElement("span");
        s1.textContent = it.qty + "x " + it.name;
        const s2 = document.createElement("strong");
        s2.textContent = ST.formatMoney(it.price * it.qty);
        li.appendChild(s1);
        li.appendChild(s2);
        ul.appendChild(li);
      });
      card.appendChild(ul);

      if (o.obs) {
        const obs = document.createElement("div");
        obs.className = "order-obs";
        obs.textContent = "Obs.: " + o.obs;
        card.appendChild(obs);
      }

      const actions = document.createElement("div");
      actions.className = "admin-actions";

      if (o.status < 3) {
        const nextLabels = [
          "Aceitar · Em produção",
          "Saiu · A caminho",
          "Finalizar · Entregue"
        ];
        const advBtn = document.createElement("button");
        advBtn.type = "button";
        advBtn.className = "btn btn-primary btn-sm";
        advBtn.textContent = nextLabels[o.status];
        advBtn.onclick = function () {
          o.status += 1;
          saveAndRender();
          showToast("Pedido #" + o.code + ": " + CFG.statusLabelsDisplay[o.status]);
        };
        actions.appendChild(advBtn);
      }

      if (o.payStatus === "informado" && o.status < 4) {
        const confPix = document.createElement("button");
        confPix.type = "button";
        confPix.className = "btn btn-sea btn-sm";
        confPix.textContent = "Confirmar Pix";
        confPix.onclick = function () {
          o.payStatus = "confirmado";
          saveAndRender();
          showToast("Pix do pedido #" + o.code + " confirmado");
        };
        actions.appendChild(confPix);
      } else {
        const pBadge = document.createElement("span");
        pBadge.className = "badge " + (o.payStatus === "confirmado" ? "badge-pay-ok" : "badge-pay-end");
        pBadge.style.alignSelf = "center";
        pBadge.textContent = o.payStatus === "confirmado" ? "Pix confirmado" : "Paga no final";
        actions.appendChild(pBadge);
      }

      if (o.status < 3) {
        const cancBtn = document.createElement("button");
        cancBtn.type = "button";
        cancBtn.className = "btn btn-danger btn-sm";
        cancBtn.textContent = "Cancelar";
        cancBtn.onclick = function () {
          o.status = 4;
          saveAndRender();
          showToast("Pedido #" + o.code + " cancelado");
        };
        actions.appendChild(cancBtn);
      }

      card.appendChild(actions);
      listWrap.appendChild(card);
    });
  }

  function renderAdminMenu() {
    const wrap = $("#adminMenuList");
    wrap.innerHTML = "";

    CFG.categories.forEach(function (cat) {
      const items = state.menu.filter(function (it) { return it.cat === cat.id; });
      if (!items.length) return;

      const heading = document.createElement("h3");
      heading.className = "menu-section-title";
      heading.style.margin = "18px 0 8px";
      heading.textContent = cat.name;
      wrap.appendChild(heading);

      const box = document.createElement("div");
      box.className = "menu-list";

      items.forEach(function (it) {
        const row = document.createElement("div");
        row.className = "admin-menu-row";

        const left = document.createElement("div");
        left.style.flex = "1";
        const nm = document.createElement("div");
        nm.style.cssText = "font-weight:700;font-size:15.5px;";
        nm.textContent = it.name;
        const stTxt = document.createElement("div");
        stTxt.style.cssText = "font-size:12.5px;color:" + (it.soldOut ? "var(--status-danger-tx)" : "var(--status-ok)") + ";font-weight:700;";
        stTxt.textContent = it.soldOut ? "Esgotado (fora do cardápio)" : "Disponível";
        left.appendChild(nm);
        left.appendChild(stTxt);
        row.appendChild(left);

        const right = document.createElement("div");
        right.style.cssText = "display:flex;align-items:center;gap:10px;";

        const priceInp = document.createElement("input");
        priceInp.type = "text";
        priceInp.inputMode = "decimal";
        priceInp.className = "admin-price-input";
        priceInp.value = Number(it.price).toFixed(2).replace(".", ",");
        priceInp.setAttribute("aria-label", "Preço de " + it.name);
        priceInp.onchange = function () {
          const parsed = parseFloat(priceInp.value.replace(",", "."));
          if (parsed > 0) {
            it.price = parsed;
            saveAndRender();
            showToast("Preço atualizado: " + it.name);
          } else {
            priceInp.value = Number(it.price).toFixed(2).replace(".", ",");
          }
        };
        right.appendChild(priceInp);

        const sw = document.createElement("button");
        sw.type = "button";
        sw.className = "switch" + (it.soldOut ? "" : " is-on");
        sw.setAttribute("role", "switch");
        sw.setAttribute("aria-checked", String(!it.soldOut));
        sw.setAttribute("aria-label", "Alternar disponibilidade de " + it.name);
        sw.onclick = function () {
          it.soldOut = !it.soldOut;
          saveAndRender();
          showToast(it.name + (it.soldOut ? " marcado como esgotado" : " disponível novamente"));
        };
        right.appendChild(sw);

        row.appendChild(right);
        box.appendChild(row);
      });

      wrap.appendChild(box);
    });
  }

  function renderAdminQrs() {
    const grid = $("#adminQrGrid");
    grid.innerHTML = "";
    const baseHref = window.location.href.split("?")[0].split("#")[0];

    CFG.mesasPreset.forEach(function (m) {
      const url = baseHref + "?mesa=" + m.id;
      const card = document.createElement("div");
      card.className = "qr-card";

      const title = document.createElement("div");
      title.className = "qr-card-title";
      title.textContent = "Mesa " + m.id;
      card.appendChild(title);

      const sub = document.createElement("div");
      sub.className = "qr-card-sub";
      sub.textContent = m.id.charAt(0) === "A" ? "Pé na areia" : "Orla";
      card.appendChild(sub);

      const qr = document.createElement("div");
      qr.className = "qr-card-code";
      qr.innerHTML = ST.createVisualQrSvg(url);
      card.appendChild(qr);

      const testBtn = document.createElement("button");
      testBtn.type = "button";
      testBtn.className = "btn btn-secondary btn-sm";
      testBtn.style.width = "100%";
      testBtn.textContent = "Testar " + m.id;
      testBtn.onclick = function () {
        mesaCode = m.id;
        ST.setPref("mesa", mesaCode);
        currentMode = "client";
        clientTab = "menu";
        renderAll();
        showToast("Simulando QR da " + m.label);
      };
      card.appendChild(testBtn);

      grid.appendChild(card);
    });
  }

  /* ==================== EVENTOS E INICIALIZACAO ==================== */

  function renderAll() {
    renderHeader();
    renderClientTabs();
    renderCategoryPills();
    renderMenuList();
    renderClientOrders();
    renderBagBar();
    renderAdmin();
  }

  function bindEvents() {
    $("#switchClientBtn").onclick = function () {
      currentMode = "client";
      renderAll();
    };
    $("#switchAdminBtn").onclick = function () {
      requestAdminAccess();
    };
    $("#footerAdminBtn").onclick = function () {
      requestAdminAccess();
    };
    $("#mesaChangeBtn").onclick = openMesaPicker;

    $("#tabMenuBtn").onclick = function () {
      clientTab = "menu";
      renderClientTabs();
      renderBagBar();
    };
    $("#tabOrdersBtn").onclick = function () {
      clientTab = "orders";
      renderClientTabs();
      renderClientOrders();
      renderBagBar();
    };

    const searchInp = $("#searchInput");
    const searchClr = $("#searchClear");
    searchInp.addEventListener("input", function () {
      searchQuery = searchInp.value;
      searchClr.classList.toggle("is-visible", searchQuery.length > 0);
      renderMenuList();
    });
    searchClr.onclick = function () {
      searchQuery = "";
      searchInp.value = "";
      searchClr.classList.remove("is-visible");
      renderMenuList();
    };

    $("#bagBar").onclick = openCheckoutSheet;
    $("#sheetClose").onclick = closeSheet;
    $("#sheetBackdrop").onclick = function (e) {
      if (e.target.id === "sheetBackdrop") closeSheet();
    };

    document.querySelectorAll("[data-admin-tab]").forEach(function (b) {
      b.onclick = function () {
        adminTab = b.getAttribute("data-admin-tab");
        renderAdmin();
      };
    });

    $("#filterActiveBtn").onclick = function () {
      adminFilter = "active";
      renderAdminOrders();
    };
    $("#filterAllBtn").onclick = function () {
      adminFilter = "all";
      renderAdminOrders();
    };

    $("#adminAddForm").onsubmit = function (e) {
      e.preventDefault();
      const name = $("#newItemName").value.trim();
      const price = parseFloat($("#newItemPrice").value.replace(",", "."));
      const cat = $("#newItemCat").value;
      if (!name || !(price > 0)) {
        showToast("Informe nome e preço válido.");
        return;
      }
      state.menu.push({
        id: "custom-" + Date.now(),
        cat: cat,
        name: name,
        desc: "Adicionado pelo painel",
        price: price,
        soldOut: false,
        confirmPrice: true
      });
      $("#newItemName").value = "";
      $("#newItemPrice").value = "";
      saveAndRender();
      showToast(name + " entrou no cardápio");
    };

    $("#resetDemoBtn").onclick = function () {
      state = ST.resetAll();
      cart = {};
      renderAll();
      showToast("Dados de demonstração zerados");
    };

    $("#exitAdminBtn").onclick = function () {
      currentMode = "client";
      renderAll();
    };

    /* Sincronizacao entre abas no mesmo navegador */
    window.addEventListener("storage", function (ev) {
      if (ev.key === CFG.storageKey) {
        state = ST.loadState();
        renderAll();
      }
    });

    /* Popular select de categorias do admin */
    const catSel = $("#newItemCat");
    CFG.categories.forEach(function (c) {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = c.name;
      catSel.appendChild(opt);
    });
  }

  bindEvents();
  if (window.location.hash === "#dono") {
    adminUnlocked = true;
    currentMode = "admin";
  }
  renderAll();
})();
