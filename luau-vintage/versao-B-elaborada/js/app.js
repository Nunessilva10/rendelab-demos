/* ==========================================================================
   APLICACAO DA VERSAO B · CARDAPIO ELABORADO COM FOTOS + ADICIONAIS
   Sem reservas. 100% localStorage + sincronizacao entre abas.
   ========================================================================== */

(function () {
  const CFG = window.LUAU_CONFIG;
  const ST = window.LUAU_STORE;

  let state = ST.loadState();
  let cart = []; // [{ uid, itemId, name, basePrice, addons:[{id,name,price}], obs, qty }]
  let currentMode = "client"; // "client" | "admin"
  let clientScreen = "menu";  // "menu" | "orders"
  let adminTab = "orders";    // "orders" | "menu" | "qr"
  let mobileQueueCol = 0;     // 0 Recebidos, 1 Em producao, 2 A caminho
  let adminUnlocked = false;
  let activeCat = "destaques";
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

  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("is-open");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("is-open");
    }, 2400);
  }

  function openSheet(title, bodyBuilder, footBuilder) {
    $("#sheetTitle").textContent = title;
    const body = $("#sheetBody");
    const foot = $("#sheetFoot");
    body.innerHTML = "";
    foot.innerHTML = "";
    bodyBuilder(body);
    if (footBuilder) {
      foot.style.display = "flex";
      footBuilder(foot);
    } else {
      foot.style.display = "none";
    }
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
    return state.menu.find(function (m) { return m.id === id; }) || null;
  }

  function unitPriceOfLine(line) {
    const addSum = (line.addons || []).reduce(function (a, x) { return a + Number(x.price || 0); }, 0);
    return Number(line.basePrice || 0) + addSum;
  }

  function pruneSoldOutFromCart() {
    cart = cart.filter(function (line) {
      const it = findMenuItem(line.itemId);
      return it && !it.soldOut && line.qty > 0;
    });
  }

  function getCartStats() {
    pruneSoldOutFromCart();
    let count = 0;
    let total = 0;
    cart.forEach(function (line) {
      count += line.qty;
      total += unitPriceOfLine(line) * line.qty;
    });
    return { count: count, total: total };
  }

  function formatTime(iso) {
    try {
      const d = new Date(iso);
      return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    } catch (e) {
      return "";
    }
  }

  /* ==================== TOPO E MESA ==================== */

  function renderTop() {
    $("#mesaPillText").textContent = ST.formatMesa(mesaCode);
    $("#switchClientBtn").classList.toggle("is-active", currentMode === "client");
    $("#switchAdminBtn").classList.toggle("is-active", currentMode === "admin");

    $("#clientRoot").classList.toggle("is-active", currentMode === "client");
    $("#adminRoot").classList.toggle("is-active", currentMode === "admin");

    $("#menuView").classList.toggle("is-active", clientScreen === "menu");
    $("#ordersView").classList.toggle("is-active", clientScreen === "orders");

    /* Pilula de pedido ativo no topo */
    const myIds = ST.getMyOrderIds();
    const myOrders = state.orders.filter(function (o) { return myIds.indexOf(o.id) !== -1; });
    const latestActive = myOrders.find(function (o) { return o.status < 3; }) || myOrders[0];
    const strip = $("#activeOrderStrip");
    if (latestActive && clientScreen === "menu") {
      strip.classList.add("is-visible");
      $("#activeOrderText").textContent =
        "Pedido #" + latestActive.code + " · " + CFG.statusLabelsDisplay[latestActive.status] + " · Ver";
    } else {
      strip.classList.remove("is-visible");
    }
  }

  function openMesaPicker() {
    openSheet("Sua mesa ou cadeira", function (body) {
      const p = document.createElement("p");
      p.style.cssText = "font-size:13.5px;color:var(--text-muted);margin-bottom:12px;";
      p.textContent = "Toque na sua mesa ou informe o número da cadeira na areia.";
      body.appendChild(p);

      const grid = document.createElement("div");
      grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:8px;";
      CFG.mesasPreset.forEach(function (m) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "pay-tab" + (mesaCode === m.id ? " is-on" : "");
        b.textContent = m.label;
        b.onclick = function () {
          mesaCode = m.id;
          ST.setPref("mesa", mesaCode);
          closeSheet();
          renderTop();
          showToast("Local definido: " + m.label);
        };
        grid.appendChild(b);
      });
      body.appendChild(grid);

      const field = document.createElement("div");
      field.className = "field";
      field.innerHTML = '<label for="customMesa">Ou digite outro código</label>' +
        '<input id="customMesa" maxlength="12" placeholder="Ex.: C4">';
      body.appendChild(field);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-cta";
      btn.style.marginTop = "12px";
      btn.textContent = "Usar código";
      btn.onclick = function () {
        const val = $("#customMesa").value.trim().toUpperCase();
        if (!val) return;
        mesaCode = val;
        ST.setPref("mesa", mesaCode);
        closeSheet();
        renderTop();
        showToast("Local atualizado: " + ST.formatMesa(mesaCode));
      };
      body.appendChild(btn);
    });
  }

  /* ==================== CATEGORIAS, DESTAQUES E LISTA ==================== */

  function renderCategoryBar() {
    const scroll = $("#catScroll");
    scroll.innerHTML = "";
    const tabs = [{ id: "destaques", name: "Destaques" }].concat(
      CFG.categories.map(function (c) { return { id: c.id, name: c.name }; })
    );
    tabs.forEach(function (t) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-tab" + (activeCat === t.id ? " is-active" : "");
      btn.textContent = t.name;
      btn.onclick = function () {
        activeCat = t.id;
        renderCategoryBar();
        const el = document.getElementById("sec-" + t.id);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      };
      scroll.appendChild(btn);
    });
  }

  function renderDestaques() {
    const wrap = $("#destaquesWrap");
    const row = $("#destRow");
    row.innerHTML = "";
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      wrap.style.display = "none";
      return;
    }
    const items = state.menu.filter(function (it) { return it.featured; });
    if (!items.length) {
      wrap.style.display = "none";
      return;
    }
    wrap.style.display = "block";

    items.forEach(function (it) {
      const card = document.createElement("article");
      card.className = "dest-card" + (it.soldOut ? " is-soldout" : "");
      card.setAttribute("data-item-id", it.id);

      const media = document.createElement("div");
      media.className = "dest-media";
      const img = document.createElement("img");
      img.src = it.img;
      img.alt = it.name;
      img.loading = "lazy";
      media.appendChild(img);
      if (it.isPhoto) {
        const tag = document.createElement("span");
        tag.className = "foto-tag";
        tag.textContent = "Imagem ilustrativa";
        media.appendChild(tag);
      }
      card.appendChild(media);

      const body = document.createElement("div");
      body.className = "dest-body";
      const nm = document.createElement("div");
      nm.className = "dest-name";
      nm.textContent = it.name;
      body.appendChild(nm);

      const foot = document.createElement("div");
      foot.className = "dest-foot";
      const pr = document.createElement("span");
      pr.className = "item-price";
      pr.textContent = ST.formatMoney(it.price);
      foot.appendChild(pr);

      if (it.soldOut) {
        const sold = document.createElement("span");
        sold.className = "pill pill-sold";
        sold.textContent = "Esgotado";
        foot.appendChild(sold);
      } else {
        const plus = document.createElement("button");
        plus.type = "button";
        plus.className = "btn-plus";
        plus.setAttribute("aria-label", "Escolher " + it.name);
        plus.textContent = "+";
        plus.onclick = function (e) {
          e.stopPropagation();
          openItemSheet(it);
        };
        foot.appendChild(plus);
      }

      body.appendChild(foot);
      card.appendChild(body);
      card.onclick = function () {
        if (it.soldOut) {
          showToast(it.name + " está esgotado agora.");
          return;
        }
        openItemSheet(it);
      };
      row.appendChild(card);
    });
  }

  function renderCategories() {
    const container = $("#categoriesContainer");
    container.innerHTML = "";
    const q = searchQuery.trim().toLowerCase();
    let count = 0;

    CFG.categories.forEach(function (cat) {
      const items = state.menu.filter(function (it) {
        if (it.cat !== cat.id) return false;
        if (!q) return true;
        return it.name.toLowerCase().indexOf(q) !== -1 || (it.desc || "").toLowerCase().indexOf(q) !== -1;
      });
      if (!items.length) return;
      count += items.length;

      const sec = document.createElement("section");
      const head = document.createElement("div");
      head.className = "sec-head";
      head.id = "sec-" + cat.id;

      const h3 = document.createElement("h3");
      h3.className = "sec-title";
      h3.textContent = cat.name;
      head.appendChild(h3);

      const wave = document.createElement("span");
      wave.className = "sec-wave";
      wave.setAttribute("aria-hidden", "true");
      head.appendChild(wave);

      if (cat.subtitle) {
        const sub = document.createElement("p");
        sub.className = "sec-sub";
        sub.textContent = cat.subtitle;
        head.appendChild(sub);
      }
      sec.appendChild(head);

      const grid = document.createElement("div");
      grid.className = "items-grid";

      items.forEach(function (it) {
        const row = document.createElement("article");
        row.className = "item-row" + (it.soldOut ? " is-soldout" : "");
        row.setAttribute("data-item-id", it.id);

        const info = document.createElement("div");
        info.className = "item-info";

        const title = document.createElement("div");
        title.className = "item-title";
        title.textContent = it.name;
        info.appendChild(title);

        if (it.desc) {
          const desc = document.createElement("div");
          desc.className = "item-desc";
          desc.textContent = it.desc;
          info.appendChild(desc);
        }

        const meta = document.createElement("div");
        meta.className = "item-meta";
        const pr = document.createElement("span");
        pr.className = "item-price";
        pr.textContent = ST.formatMoney(it.price);
        meta.appendChild(pr);
        if (it.soldOut) {
          const sold = document.createElement("span");
          sold.className = "pill pill-sold";
          sold.textContent = "Esgotado";
          meta.appendChild(sold);
        }
        info.appendChild(meta);
        row.appendChild(info);

        const right = document.createElement("div");
        right.className = "item-right";
        const thumb = document.createElement("div");
        thumb.className = "item-thumb";
        const img = document.createElement("img");
        img.src = it.img;
        img.alt = it.name;
        if (it.isPhoto) img.loading = "lazy";
        thumb.appendChild(img);
        right.appendChild(thumb);

        const plus = document.createElement("button");
        plus.type = "button";
        plus.className = "btn-plus";
        plus.disabled = !!it.soldOut;
        plus.setAttribute("aria-label", "Adicionar " + it.name);
        plus.textContent = "+";
        plus.onclick = function (e) {
          e.stopPropagation();
          if (!it.soldOut) openItemSheet(it);
        };
        right.appendChild(plus);
        row.appendChild(right);

        row.onclick = function () {
          if (it.soldOut) {
            showToast(it.name + " está esgotado agora.");
            return;
          }
          openItemSheet(it);
        };

        grid.appendChild(row);
      });

      sec.appendChild(grid);
      container.appendChild(sec);
    });

    if (count === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-box";
      empty.innerHTML = "<strong>Nenhum item encontrado</strong>Tente buscar outro nome ou limpe a pesquisa.";
      container.appendChild(empty);
    }
  }

  /* ==================== FICHA DO ITEM (FOTO + ADICIONAIS) ==================== */

  function openItemSheet(item) {
    let qty = 1;
    let selectedAddons = [];
    const availableAddons = CFG.addonsByCat[item.cat] || [];
    let addBtnRef = null;

    function calcSubtotal() {
      const adSum = selectedAddons.reduce(function (a, x) { return a + Number(x.price || 0); }, 0);
      return (Number(item.price) + adSum) * qty;
    }

    function updateFooterText() {
      if (addBtnRef) {
        addBtnRef.textContent = "Adicionar · " + ST.formatMoney(calcSubtotal());
      }
    }

    openSheet(
      item.name,
      function (body) {
        const hero = document.createElement("div");
        hero.className = "sheet-hero";
        const img = document.createElement("img");
        img.src = item.img;
        img.alt = item.name;
        hero.appendChild(img);
        if (item.isPhoto) {
          const tag = document.createElement("span");
          tag.className = "foto-tag";
          tag.textContent = "Imagem ilustrativa";
          hero.appendChild(tag);
        }
        body.appendChild(hero);

        const headLine = document.createElement("div");
        headLine.style.cssText = "display:flex;justify-content:space-between;align-items:baseline;gap:10px;";
        const nm = document.createElement("strong");
        nm.style.fontSize = "19px";
        nm.textContent = item.name;
        const pr = document.createElement("span");
        pr.className = "item-price";
        pr.style.fontSize = "19px";
        pr.textContent = ST.formatMoney(item.price);
        headLine.appendChild(nm);
        headLine.appendChild(pr);
        body.appendChild(headLine);

        if (item.desc) {
          const desc = document.createElement("p");
          desc.style.cssText = "font-size:13.5px;color:var(--text-muted);margin-top:4px;";
          desc.textContent = item.desc;
          body.appendChild(desc);
        }

        if (availableAddons.length) {
          const box = document.createElement("div");
          box.className = "addon-box";
          const t = document.createElement("div");
          t.className = "addon-title";
          t.textContent = "Adicionais opcionais";
          const sub = document.createElement("div");
          sub.className = "addon-sub";
          sub.textContent = "Toque para marcar o que quiser junto neste item.";
          box.appendChild(t);
          box.appendChild(sub);

          const wrap = document.createElement("div");
          wrap.className = "chip-wrap";
          availableAddons.forEach(function (ad) {
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "ad-chip";
            const ck = document.createElement("span");
            ck.textContent = "+";
            const label = document.createElement("span");
            label.textContent = ad.name;
            const prTag = document.createElement("small");
            prTag.textContent = ad.price > 0 ? "+" + ST.formatMoney(ad.price) : "Grátis";
            chip.appendChild(ck);
            chip.appendChild(label);
            chip.appendChild(prTag);

            chip.onclick = function () {
              const idx = selectedAddons.findIndex(function (x) { return x.id === ad.id; });
              if (idx === -1) {
                selectedAddons.push(ad);
                chip.classList.add("is-on");
                ck.textContent = "✓";
              } else {
                selectedAddons.splice(idx, 1);
                chip.classList.remove("is-on");
                ck.textContent = "+";
              }
              updateFooterText();
            };
            wrap.appendChild(chip);
          });
          box.appendChild(wrap);
          body.appendChild(box);
        }

        const obsField = document.createElement("div");
        obsField.className = "field";
        obsField.innerHTML = '<label for="itemObsInput">Alguma observação para este item? (opcional)</label>' +
          '<input id="itemObsInput" maxlength="120" placeholder="Ex.: bem passado, sem orégano">';
        body.appendChild(obsField);
      },
      function (foot) {
        const stepper = document.createElement("div");
        stepper.className = "stepper";
        const minus = document.createElement("button");
        minus.type = "button";
        minus.textContent = "−";
        minus.disabled = true;
        const val = document.createElement("span");
        val.textContent = "1";
        const plus = document.createElement("button");
        plus.type = "button";
        plus.textContent = "+";

        minus.onclick = function () {
          if (qty > 1) {
            qty -= 1;
            val.textContent = String(qty);
            minus.disabled = qty <= 1;
            updateFooterText();
          }
        };
        plus.onclick = function () {
          qty += 1;
          val.textContent = String(qty);
          minus.disabled = false;
          updateFooterText();
        };
        stepper.appendChild(minus);
        stepper.appendChild(val);
        stepper.appendChild(plus);
        foot.appendChild(stepper);

        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "btn btn-cta";
        addBtn.style.flex = "1";
        addBtnRef = addBtn;
        updateFooterText();
        addBtn.onclick = function () {
          const obs = ($("#itemObsInput") ? $("#itemObsInput").value.trim() : "");
          cart.push({
            uid: "c_" + Date.now() + "_" + Math.floor(Math.random() * 999),
            itemId: item.id,
            name: item.name,
            basePrice: item.price,
            addons: selectedAddons.slice(),
            obs: obs,
            qty: qty
          });
          closeSheet();
          renderBagBar();
          showToast(qty + "x " + item.name + " na sacola");
        };
        foot.appendChild(addBtn);
      }
    );
  }

  /* ==================== SACOLA + FINALIZAR + PIX VISUAL ==================== */

  function renderBagBar() {
    const stats = getCartStats();
    $("#bagCount").textContent = String(stats.count);
    $("#bagTotal").textContent = ST.formatMoney(stats.total);
    const visible = currentMode === "client" && clientScreen === "menu" && stats.count > 0;
    $("#bagBar").classList.toggle("is-visible", visible);
  }

  function openBagSheet() {
    const stats = getCartStats();
    if (stats.count === 0) return;
    let payChoice = "final";

    openSheet("Sua sacola", function (body) {
      cart.forEach(function (line, idx) {
        const card = document.createElement("div");
        card.className = "card";
        card.style.marginTop = idx === 0 ? "0" : "10px";

        const top = document.createElement("div");
        top.style.cssText = "display:flex;justify-content:space-between;align-items:flex-start;gap:10px;";

        const info = document.createElement("div");
        const nm = document.createElement("div");
        nm.style.cssText = "font-weight:800;font-size:15px;";
        nm.textContent = line.qty + "x " + line.name;
        info.appendChild(nm);
        if (line.addons && line.addons.length) {
          const ad = document.createElement("div");
          ad.className = "order-addons";
          ad.textContent = "+ " + line.addons.map(function (x) { return x.name; }).join(", ");
          info.appendChild(ad);
        }
        if (line.obs) {
          const ob = document.createElement("div");
          ob.className = "order-obs";
          ob.textContent = "Obs.: " + line.obs;
          info.appendChild(ob);
        }
        top.appendChild(info);

        const right = document.createElement("div");
        right.style.cssText = "text-align:right;";
        const pr = document.createElement("div");
        pr.className = "item-price";
        pr.style.fontSize = "15px";
        pr.textContent = ST.formatMoney(unitPriceOfLine(line) * line.qty);
        const rm = document.createElement("button");
        rm.type = "button";
        rm.style.cssText = "font-size:12px;color:#FFB4AE;text-decoration:underline;margin-top:4px;";
        rm.textContent = "Remover";
        rm.onclick = function () {
          cart.splice(idx, 1);
          renderBagBar();
          if (cart.length === 0) closeSheet();
          else openBagSheet();
        };
        right.appendChild(pr);
        right.appendChild(rm);
        top.appendChild(right);
        card.appendChild(top);
        body.appendChild(card);
      });

      const totLine = document.createElement("div");
      totLine.style.cssText = "display:flex;justify-content:space-between;align-items:center;padding:14px 4px 4px;font-size:18px;font-weight:800;";
      const tLbl = document.createElement("span");
      tLbl.textContent = "Total";
      const tVal = document.createElement("span");
      tVal.style.color = "var(--brand-gold)";
      tVal.textContent = ST.formatMoney(stats.total);
      totLine.appendChild(tLbl);
      totLine.appendChild(tVal);
      body.appendChild(totLine);

      /* Mesa */
      const mField = document.createElement("div");
      mField.className = "field";
      const mLbl = document.createElement("label");
      mLbl.setAttribute("for", "bagMesaSel");
      mLbl.textContent = "Mesa ou cadeira na areia";
      mField.appendChild(mLbl);
      const mSel = document.createElement("select");
      mSel.id = "bagMesaSel";
      let hasMesa = false;
      CFG.mesasPreset.forEach(function (m) {
        const opt = document.createElement("option");
        opt.value = m.id;
        opt.textContent = m.label;
        if (m.id === mesaCode) {
          opt.selected = true;
          hasMesa = true;
        }
        mSel.appendChild(opt);
      });
      if (!hasMesa && mesaCode) {
        const opt = document.createElement("option");
        opt.value = mesaCode;
        opt.textContent = ST.formatMesa(mesaCode);
        opt.selected = true;
        mSel.insertBefore(opt, mSel.firstChild);
      }
      mField.appendChild(mSel);
      body.appendChild(mField);

      /* Nome */
      const nField = document.createElement("div");
      nField.className = "field";
      const nLbl = document.createElement("label");
      nLbl.setAttribute("for", "bagNameInput");
      nLbl.textContent = "Seu nome (para entregar na mesa)";
      nField.appendChild(nLbl);
      const nInp = document.createElement("input");
      nInp.id = "bagNameInput";
      nInp.maxLength = 40;
      nInp.placeholder = "Ex.: Rafael";
      nInp.value = ST.getPref("customerName", "");
      nField.appendChild(nInp);
      body.appendChild(nField);

      /* Pagamento */
      const pField = document.createElement("div");
      pField.className = "field";
      const pLbl = document.createElement("label");
      pLbl.textContent = "Pagamento";
      pField.appendChild(pLbl);
      const pTabs = document.createElement("div");
      pTabs.className = "pay-tabs";
      const pFinal = document.createElement("button");
      pFinal.type = "button";
      pFinal.className = "pay-tab is-on";
      pFinal.textContent = "Pagar no final";
      const pPix = document.createElement("button");
      pPix.type = "button";
      pPix.className = "pay-tab";
      pPix.textContent = "Pix (visual demo)";
      pFinal.onclick = function () {
        payChoice = "final";
        pFinal.classList.add("is-on");
        pPix.classList.remove("is-on");
      };
      pPix.onclick = function () {
        payChoice = "pix";
        pPix.classList.add("is-on");
        pFinal.classList.remove("is-on");
      };
      pTabs.appendChild(pFinal);
      pTabs.appendChild(pPix);
      pField.appendChild(pTabs);
      body.appendChild(pField);

      const err = document.createElement("p");
      err.style.cssText = "color:#FFB4AE;font-size:13px;font-weight:700;margin-top:10px;display:none;";
      body.appendChild(err);

      const sendBtn = document.createElement("button");
      sendBtn.type = "button";
      sendBtn.className = "btn btn-cta";
      sendBtn.style.marginTop = "16px";
      sendBtn.textContent = "Enviar pedido · " + ST.formatMoney(stats.total);
      sendBtn.onclick = function () {
        const customerName = nInp.value.trim();
        if (customerName.length < 2) {
          err.textContent = "Informe seu nome para a equipe identificar seu pedido.";
          err.style.display = "block";
          nInp.focus();
          return;
        }
        const chosenMesa = mSel.value;
        mesaCode = chosenMesa;
        ST.setPref("mesa", mesaCode);
        ST.setPref("customerName", customerName);

        const orderId = "ordB_" + Date.now() + "_" + Math.floor(Math.random() * 999);
        const code = String(state.nextCodeNum++);
        const order = {
          id: orderId,
          code: code,
          mesa: chosenMesa,
          customerName: customerName,
          items: cart.map(function (l) {
            return {
              name: l.name,
              qty: l.qty,
              unitPrice: unitPriceOfLine(l),
              addons: l.addons || [],
              obs: l.obs || ""
            };
          }),
          total: stats.total,
          status: 0,
          payMethod: payChoice,
          payStatus: "pendente",
          createdAt: new Date().toISOString()
        };

        state.orders.unshift(order);
        ST.pushMyOrderId(orderId);
        cart = [];
        saveAndRender();

        if (payChoice === "pix") {
          openPixSheet(order);
        } else {
          closeSheet();
          clientScreen = "orders";
          renderAll();
          showToast("Pedido #" + code + " enviado para o Luau!");
        }
      };
      body.appendChild(sendBtn);

      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "btn btn-sec";
      clearBtn.style.marginTop = "8px";
      clearBtn.textContent = "Limpar sacola";
      clearBtn.onclick = function () {
        cart = [];
        closeSheet();
        renderBagBar();
      };
      body.appendChild(clearBtn);
    });
  }

  function openPixSheet(order) {
    const code = ST.buildDemoPixCode(order.total, "LUAUB" + order.code);
    openSheet("Pix ilustrativo · Pedido #" + order.code, function (body) {
      const box = document.createElement("div");
      box.className = "pix-box";

      const warn = document.createElement("div");
      warn.className = "pix-warn";
      warn.textContent = "Pix apenas visual de demonstração. Chave falsa: demo@rendelab.com. Não pague de verdade.";
      box.appendChild(warn);

      const val = document.createElement("div");
      val.style.cssText = "font-size:24px;font-weight:800;color:var(--brand-gold);margin-bottom:10px;";
      val.textContent = ST.formatMoney(order.total);
      box.appendChild(val);

      const qr = document.createElement("div");
      qr.className = "pix-qr";
      qr.innerHTML = ST.createVisualQrSvg(code);
      box.appendChild(qr);

      const codeEl = document.createElement("div");
      codeEl.className = "pix-code";
      codeEl.textContent = code;
      box.appendChild(codeEl);

      const cpBtn = document.createElement("button");
      cpBtn.type = "button";
      cpBtn.className = "btn btn-sec";
      cpBtn.textContent = "Copiar código Pix demo";
      cpBtn.onclick = function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).catch(function () {});
        }
        cpBtn.textContent = "Código copiado";
        showToast("Código Pix demo copiado");
      };
      box.appendChild(cpBtn);

      const simBtn = document.createElement("button");
      simBtn.type = "button";
      simBtn.className = "btn btn-sea";
      simBtn.style.marginTop = "10px";
      simBtn.textContent = "Simular: Já paguei o Pix";
      simBtn.onclick = function () {
        const found = state.orders.find(function (o) { return o.id === order.id; });
        if (found) {
          found.payMethod = "pix";
          found.payStatus = "informado";
          saveAndRender();
        }
        closeSheet();
        clientScreen = "orders";
        renderAll();
        showToast("Pix simulado! Confirme no Painel do dono.");
      };
      box.appendChild(simBtn);

      const trackBtn = document.createElement("button");
      trackBtn.type = "button";
      trackBtn.className = "btn btn-sec";
      trackBtn.style.marginTop = "8px";
      trackBtn.textContent = "Ver andamento do pedido";
      trackBtn.onclick = function () {
        closeSheet();
        clientScreen = "orders";
        renderAll();
      };
      box.appendChild(trackBtn);

      body.appendChild(box);
    });
  }

  /* ==================== ACOMPANHAMENTO DO CLIENTE ==================== */

  function buildSteps(status) {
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
      cell.appendChild(document.createElement("i"));
      cell.appendChild(document.createTextNode(lbl));
      bar.appendChild(cell);
    });
    return bar;
  }

  function renderOrdersList() {
    const wrap = $("#clientOrdersList");
    wrap.innerHTML = "";
    const myIds = ST.getMyOrderIds();
    const list = state.orders.filter(function (o) { return myIds.indexOf(o.id) !== -1; });

    if (!list.length) {
      const empty = document.createElement("div");
      empty.className = "empty-box";
      empty.innerHTML = "<strong>Nenhum pedido feito ainda</strong>Volte ao cardápio, escolha seus espetos com adicionais e acompanhe aqui.";
      wrap.appendChild(empty);
      return;
    }

    list.forEach(function (o) {
      const card = document.createElement("article");
      card.className = "card" + (o.status === 0 ? " is-new" : "");

      const codeBox = document.createElement("div");
      codeBox.className = "order-code-box";
      const sm = document.createElement("small");
      sm.textContent = ST.formatMesa(o.mesa) + " · " + o.customerName;
      const num = document.createElement("strong");
      num.textContent = "#" + o.code;
      codeBox.appendChild(sm);
      codeBox.appendChild(num);
      card.appendChild(codeBox);

      const top = document.createElement("div");
      top.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;";
      const meta = document.createElement("span");
      meta.style.cssText = "font-size:13px;color:var(--text-muted);font-weight:700;";
      meta.textContent = formatTime(o.createdAt) + " · " + ST.formatMoney(o.total);
      const pill = document.createElement("span");
      pill.className = "pill pill-s" + o.status;
      pill.textContent = CFG.statusLabelsDisplay[o.status];
      top.appendChild(meta);
      top.appendChild(pill);
      card.appendChild(top);

      if (o.status < 4) {
        card.appendChild(buildSteps(o.status));
      }

      const ul = document.createElement("ul");
      ul.className = "order-items";
      o.items.forEach(function (it) {
        const li = document.createElement("li");
        const row = document.createElement("div");
        row.style.cssText = "display:flex;justify-content:space-between;gap:8px;";
        const s1 = document.createElement("span");
        s1.textContent = it.qty + "x " + it.name;
        const s2 = document.createElement("strong");
        s2.style.color = "var(--brand-gold)";
        s2.textContent = ST.formatMoney(it.unitPrice * it.qty);
        row.appendChild(s1);
        row.appendChild(s2);
        li.appendChild(row);
        if (it.addons && it.addons.length) {
          const ad = document.createElement("div");
          ad.className = "order-addons";
          ad.textContent = "+ " + it.addons.map(function (x) { return x.name; }).join(", ");
          li.appendChild(ad);
        }
        if (it.obs) {
          const ob = document.createElement("div");
          ob.className = "order-obs";
          ob.textContent = "Obs.: " + it.obs;
          li.appendChild(ob);
        }
        ul.appendChild(li);
      });
      card.appendChild(ul);

      const foot = document.createElement("div");
      foot.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;";
      const pPill = document.createElement("span");
      if (o.payStatus === "confirmado") {
        pPill.className = "pill pill-pay-ok";
        pPill.textContent = "Pix confirmado";
      } else if (o.payStatus === "informado") {
        pPill.className = "pill pill-pay-pix";
        pPill.textContent = "Pix enviado (aguardando painel)";
      } else {
        pPill.className = "pill pill-pay-end";
        pPill.textContent = "Paga no final";
      }
      foot.appendChild(pPill);

      if (o.payStatus === "pendente" && o.status < 4) {
        const pBtn = document.createElement("button");
        pBtn.type = "button";
        pBtn.className = "btn btn-sea btn-sm";
        pBtn.textContent = "Simular Pix";
        pBtn.onclick = function () { openPixSheet(o); };
        foot.appendChild(pBtn);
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
    openSheet("Painel do dono · PIN", function (body) {
      const p = document.createElement("p");
      p.style.cssText = "font-size:14px;color:var(--text-muted);margin-bottom:8px;";
      p.textContent = "Digite o PIN de demonstração (1234) para acompanhar pedidos e esgotar itens.";
      body.appendChild(p);

      const field = document.createElement("div");
      field.className = "field";
      field.innerHTML = '<label for="pinField">PIN</label>' +
        '<input id="pinField" type="password" inputmode="numeric" maxlength="8" placeholder="1234">';
      body.appendChild(field);

      const err = document.createElement("p");
      err.style.cssText = "color:#FFB4AE;font-size:13px;font-weight:700;margin-top:8px;display:none;";
      body.appendChild(err);

      function tryPin(val) {
        if (val === CFG.demoPin) {
          adminUnlocked = true;
          currentMode = "admin";
          closeSheet();
          renderAll();
          showToast("Painel do dono aberto");
        } else {
          err.textContent = "PIN errado. Na demonstração use 1234.";
          err.style.display = "block";
        }
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-cta";
      btn.style.marginTop = "14px";
      btn.textContent = "Entrar";
      btn.onclick = function () { tryPin($("#pinField").value.trim()); };
      body.appendChild(btn);

      const fast = document.createElement("button");
      fast.type = "button";
      fast.className = "btn btn-sec";
      fast.style.marginTop = "8px";
      fast.textContent = "Entrar rápido (PIN 1234)";
      fast.onclick = function () { tryPin(CFG.demoPin); };
      body.appendChild(fast);

      setTimeout(function () {
        const inp = $("#pinField");
        if (inp) {
          inp.focus();
          inp.onkeydown = function (e) { if (e.key === "Enter") tryPin(inp.value.trim()); };
        }
      }, 40);
    });
  }

  function buildAdminOrderCard(o) {
    const card = document.createElement("article");
    card.className = "card" + (o.status === 0 ? " is-new" : "");

    const top = document.createElement("div");
    top.style.cssText = "display:flex;justify-content:space-between;align-items:flex-start;gap:8px;";
    const left = document.createElement("div");
    const t = document.createElement("div");
    t.style.cssText = "font-weight:800;font-size:15.5px;";
    t.textContent = ST.formatMesa(o.mesa) + " · " + o.customerName;
    const sub = document.createElement("div");
    sub.style.cssText = "font-size:12.5px;color:var(--text-muted);margin-top:2px;";
    sub.textContent = "#" + o.code + " · " + formatTime(o.createdAt) + " · " + ST.formatMoney(o.total);
    left.appendChild(t);
    left.appendChild(sub);
    top.appendChild(left);

    const pill = document.createElement("span");
    pill.className = "pill pill-s" + o.status;
    pill.textContent = CFG.statusLabelsDisplay[o.status];
    top.appendChild(pill);
    card.appendChild(top);

    const ul = document.createElement("ul");
    ul.className = "order-items";
    o.items.forEach(function (it) {
      const li = document.createElement("li");
      const r = document.createElement("div");
      r.style.cssText = "display:flex;justify-content:space-between;gap:8px;";
      const s1 = document.createElement("span");
      s1.textContent = it.qty + "x " + it.name;
      const s2 = document.createElement("strong");
      s2.style.color = "var(--brand-gold)";
      s2.textContent = ST.formatMoney(it.unitPrice * it.qty);
      r.appendChild(s1);
      r.appendChild(s2);
      li.appendChild(r);
      if (it.addons && it.addons.length) {
        const ad = document.createElement("div");
        ad.className = "order-addons";
        ad.textContent = "+ " + it.addons.map(function (x) { return x.name; }).join(", ");
        li.appendChild(ad);
      }
      if (it.obs) {
        const ob = document.createElement("div");
        ob.className = "order-obs";
        ob.textContent = "Obs.: " + it.obs;
        li.appendChild(ob);
      }
      ul.appendChild(li);
    });
    card.appendChild(ul);

    const acts = document.createElement("div");
    acts.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;align-items:center;";

    if (o.status < 3) {
      const nextLbl = ["Aceitar · Em produção", "Saiu · A caminho", "Marcar Entregue"];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-cta btn-sm";
      btn.textContent = nextLbl[o.status];
      btn.onclick = function () {
        o.status += 1;
        saveAndRender();
        showToast("Pedido #" + o.code + ": " + CFG.statusLabelsDisplay[o.status]);
      };
      acts.appendChild(btn);
    }

    if (o.payStatus === "informado" && o.status < 4) {
      const pBtn = document.createElement("button");
      pBtn.type = "button";
      pBtn.className = "btn btn-sea btn-sm";
      pBtn.textContent = "Confirmar Pix";
      pBtn.onclick = function () {
        o.payStatus = "confirmado";
        saveAndRender();
        showToast("Pix #" + o.code + " confirmado");
      };
      acts.appendChild(pBtn);
    } else {
      const pBadge = document.createElement("span");
      pBadge.className = "pill " + (o.payStatus === "confirmado" ? "pill-pay-ok" : "pill-pay-end");
      pBadge.textContent = o.payStatus === "confirmado" ? "Pix confirmado" : "Paga no final";
      acts.appendChild(pBadge);
    }

    if (o.status < 3) {
      const canc = document.createElement("button");
      canc.type = "button";
      canc.className = "btn btn-danger btn-sm";
      canc.textContent = "Cancelar";
      canc.onclick = function () {
        o.status = 4;
        saveAndRender();
        showToast("Pedido #" + o.code + " cancelado");
      };
      acts.appendChild(canc);
    }

    card.appendChild(acts);
    return card;
  }

  function renderAdmin() {
    if (currentMode !== "admin") return;

    const openOrders = state.orders.filter(function (o) { return o.status < 3; });
    const doneOrders = state.orders.filter(function (o) { return o.status === 3; });
    const totalSales = state.orders
      .filter(function (o) { return o.status < 4; })
      .reduce(function (a, o) { return a + Number(o.total || 0); }, 0);

    $("#kpiOpen").textContent = String(openOrders.length);
    $("#kpiDone").textContent = String(doneOrders.length);
    $("#kpiTotal").textContent = ST.formatMoney(totalSales);

    document.querySelectorAll("[data-admin-tab]").forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-admin-tab") === adminTab);
    });

    $("#adminOrdersPane").classList.toggle("is-active", adminTab === "orders");
    $("#adminMenuPane").classList.toggle("is-active", adminTab === "menu");
    $("#adminQrPane").classList.toggle("is-active", adminTab === "qr");

    if (adminTab === "orders") renderAdminQueue();
    if (adminTab === "menu") renderAdminMenu();
    if (adminTab === "qr") renderAdminQrs();
  }

  function renderAdminQueue() {
    const groups = [
      state.orders.filter(function (o) { return o.status === 0; }),
      state.orders.filter(function (o) { return o.status === 1; }),
      state.orders.filter(function (o) { return o.status === 2; })
    ];

    document.querySelectorAll("[data-qcol]").forEach(function (b) {
      const idx = Number(b.getAttribute("data-qcol"));
      b.classList.toggle("is-active", idx === mobileQueueCol);
      const names = ["Recebidos", "Em produção", "A caminho"];
      b.textContent = names[idx] + " (" + groups[idx].length + ")";
    });

    [0, 1, 2].forEach(function (idx) {
      const col = $("#qCol" + idx);
      col.classList.toggle("is-active", idx === mobileQueueCol);
      const list = $("#qList" + idx);
      list.innerHTML = "";
      $("#qCount" + idx).textContent = String(groups[idx].length);
      if (!groups[idx].length) {
        const empty = document.createElement("div");
        empty.className = "empty-box";
        empty.textContent = "Nenhum pedido nesta etapa.";
        list.appendChild(empty);
      } else {
        groups[idx].forEach(function (o) {
          list.appendChild(buildAdminOrderCard(o));
        });
      }
    });

    const hist = $("#adminHistoryList");
    hist.innerHTML = "";
    const finished = state.orders.filter(function (o) { return o.status >= 3; });
    if (finished.length) {
      $("#adminHistoryWrap").style.display = "block";
      finished.forEach(function (o) { hist.appendChild(buildAdminOrderCard(o)); });
    } else {
      $("#adminHistoryWrap").style.display = "none";
    }
  }

  function renderAdminMenu() {
    const wrap = $("#adminMenuList");
    wrap.innerHTML = "";

    CFG.categories.forEach(function (cat) {
      const items = state.menu.filter(function (it) { return it.cat === cat.id; });
      if (!items.length) return;

      const h = document.createElement("h3");
      h.className = "sec-title";
      h.style.margin = "18px 0 6px";
      h.textContent = cat.name;
      wrap.appendChild(h);

      items.forEach(function (it) {
        const row = document.createElement("div");
        row.className = "admin-menu-row";

        const left = document.createElement("div");
        left.style.flex = "1";
        const nm = document.createElement("div");
        nm.style.cssText = "font-weight:700;font-size:15px;";
        nm.textContent = it.name;
        const st = document.createElement("div");
        st.style.cssText = "font-size:12px;font-weight:700;color:" + (it.soldOut ? "#FFB4AE" : "#96F5BE") + ";";
        st.textContent = it.soldOut ? "Esgotado no cardápio" : "Disponível";
        left.appendChild(nm);
        left.appendChild(st);
        row.appendChild(left);

        const right = document.createElement("div");
        right.style.cssText = "display:flex;align-items:center;gap:10px;";

        const inp = document.createElement("input");
        inp.type = "text";
        inp.inputMode = "decimal";
        inp.className = "admin-price-input";
        inp.value = Number(it.price).toFixed(2).replace(".", ",");
        inp.setAttribute("aria-label", "Preço de " + it.name);
        inp.onchange = function () {
          const v = parseFloat(inp.value.replace(",", "."));
          if (v > 0) {
            it.price = v;
            saveAndRender();
            showToast("Preço atualizado: " + it.name);
          } else {
            inp.value = Number(it.price).toFixed(2).replace(".", ",");
          }
        };
        right.appendChild(inp);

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
        wrap.appendChild(row);
      });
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

      const t = document.createElement("div");
      t.style.cssText = "font-weight:800;font-size:15px;";
      t.textContent = "Mesa " + m.id;
      card.appendChild(t);

      const s = document.createElement("div");
      s.style.cssText = "font-size:12px;color:var(--text-muted);";
      s.textContent = m.id.charAt(0) === "A" ? "Pé na areia" : "Orla";
      card.appendChild(s);

      const qr = document.createElement("div");
      qr.className = "qr-card-code";
      qr.innerHTML = ST.createVisualQrSvg(url);
      card.appendChild(qr);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-sec btn-sm";
      btn.style.width = "100%";
      btn.textContent = "Testar " + m.id;
      btn.onclick = function () {
        mesaCode = m.id;
        ST.setPref("mesa", mesaCode);
        currentMode = "client";
        clientScreen = "menu";
        renderAll();
        showToast("Simulando QR da " + m.label);
      };
      card.appendChild(btn);
      grid.appendChild(card);
    });
  }

  /* ==================== EVENTOS E START ==================== */

  function renderAll() {
    renderTop();
    renderCategoryBar();
    renderDestaques();
    renderCategories();
    renderOrdersList();
    renderBagBar();
    renderAdmin();
  }

  function bindEvents() {
    $("#switchClientBtn").onclick = function () {
      currentMode = "client";
      renderAll();
    };
    $("#switchAdminBtn").onclick = requestAdminAccess;
    $("#footerAdminBtn").onclick = requestAdminAccess;
    $("#mesaPillBtn").onclick = openMesaPicker;

    $("#activeOrderBtn").onclick = function () {
      clientScreen = "orders";
      renderAll();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    $("#backToMenuBtn").onclick = function () {
      clientScreen = "menu";
      renderAll();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const catBar = $("#catBar");
    const searchBtn = $("#searchBtn");
    const searchInp = $("#searchInput");
    const searchClr = $("#searchClear");

    searchBtn.onclick = function () {
      const opening = !catBar.classList.contains("search-open");
      catBar.classList.toggle("search-open", opening);
      searchBtn.classList.toggle("is-active", opening);
      if (opening) {
        searchInp.focus();
      } else {
        searchQuery = "";
        searchInp.value = "";
        renderDestaques();
        renderCategories();
      }
    };
    searchInp.addEventListener("input", function () {
      searchQuery = searchInp.value;
      renderDestaques();
      renderCategories();
    });
    searchClr.onclick = function () {
      searchQuery = "";
      searchInp.value = "";
      catBar.classList.remove("search-open");
      searchBtn.classList.remove("is-active");
      renderDestaques();
      renderCategories();
    };

    $("#bagBar").onclick = openBagSheet;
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

    document.querySelectorAll("[data-qcol]").forEach(function (b) {
      b.onclick = function () {
        mobileQueueCol = Number(b.getAttribute("data-qcol"));
        renderAdminQueue();
      };
    });

    const catSel = $("#newItemCat");
    CFG.categories.forEach(function (c) {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = c.name;
      catSel.appendChild(opt);
    });

    $("#adminAddForm").onsubmit = function (e) {
      e.preventDefault();
      const name = $("#newItemName").value.trim();
      const price = parseFloat($("#newItemPrice").value.replace(",", "."));
      const cat = $("#newItemCat").value;
      if (!name || !(price > 0)) {
        showToast("Informe nome e preço válido.");
        return;
      }
      const fallbackImg = {
        espetinhos: "img/cat-espeto.svg",
        porcoes: "img/cat-porcao.svg",
        caldinhos: "img/cat-caldinho.svg",
        bebidas: "img/cat-bebida.svg"
      };
      state.menu.push({
        id: "customB-" + Date.now(),
        cat: cat,
        name: name,
        desc: "Adicionado pelo painel",
        price: price,
        soldOut: false,
        featured: false,
        img: fallbackImg[cat] || "img/cat-espeto.svg",
        isPhoto: false,
        confirmPrice: true
      });
      $("#newItemName").value = "";
      $("#newItemPrice").value = "";
      saveAndRender();
      showToast(name + " entrou no cardápio");
    };

    $("#resetDemoBtn").onclick = function () {
      state = ST.resetAll();
      cart = [];
      renderAll();
      showToast("Dados de teste zerados");
    };

    $("#exitAdminBtn").onclick = function () {
      currentMode = "client";
      renderAll();
    };

    window.addEventListener("storage", function (ev) {
      if (ev.key === CFG.storageKey) {
        state = ST.loadState();
        renderAll();
      }
    });
  }

  bindEvents();
  if (window.location.hash === "#dono") {
    adminUnlocked = true;
    currentMode = "admin";
  }
  renderAll();
})();
