/* ==========================================================================
   ESTADO LOCAL (localStorage) + SINCRONIZACAO ENTRE ABAS + PIX VISUAL DEMO
   Nao conecta ao Supabase. 100% local para demonstracao segura.
   ========================================================================== */

(function () {
  const CFG = window.LUAU_CONFIG;
  const KEY = CFG.storageKey;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createInitialState() {
    return {
      menu: clone(CFG.defaultMenu),
      orders: [],
      nextCodeNum: 101
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.menu) || !Array.isArray(parsed.orders)) {
        return createInitialState();
      }
      return parsed;
    } catch (e) {
      return createInitialState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      /* fallback silencioso caso storage esteja bloqueado */
    }
  }

  /* Preferencias do aparelho (mesa e nome do cliente) */
  function getPref(k, fallback) {
    try {
      const v = localStorage.getItem(KEY + ":pref:" + k);
      return v !== null ? v : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function setPref(k, v) {
    try {
      localStorage.setItem(KEY + ":pref:" + k, String(v));
    } catch (e) {}
  }

  function getMyOrderIds() {
    try {
      const raw = localStorage.getItem(KEY + ":myOrders");
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function pushMyOrderId(id) {
    const ids = getMyOrderIds();
    ids.unshift(id);
    try {
      localStorage.setItem(KEY + ":myOrders", JSON.stringify(ids.slice(0, 20)));
    } catch (e) {}
  }

  function clearMyOrderIds() {
    try {
      localStorage.removeItem(KEY + ":myOrders");
    } catch (e) {}
  }

  /* Gerador de payload Pix EMV visual (CHAVE FALSA demo@rendelab.com) */
  function crc16(text) {
    let crc = 0xFFFF;
    for (let i = 0; i < text.length; i++) {
      crc ^= text.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) {
        crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
      }
      crc &= 0xFFFF;
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
  }

  function emv(id, val) {
    return id + String(val.length).padStart(2, "0") + val;
  }

  function stripAccents(str) {
    return String(str).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  }

  function buildDemoPixCode(total, txid) {
    const p = CFG.pixDemo;
    const cleanTx = String(txid || "DEMO").replace(/[^A-Z0-9]/gi, "").slice(0, 25) || "DEMO";
    const base =
      emv("00", "01") +
      emv("26", emv("00", "br.gov.bcb.pix") + emv("01", p.chave)) +
      emv("52", "0000") +
      emv("53", "986") +
      emv("54", Number(total).toFixed(2)) +
      emv("58", "BR") +
      emv("59", stripAccents(p.nome).slice(0, 25)) +
      emv("60", stripAccents(p.cidade).slice(0, 15)) +
      emv("62", emv("05", cleanTx)) +
      "6304";
    return base + crc16(base);
  }

  /* QR visual SVG deterministico (funciona 100% offline sem CDN) */
  function createVisualQrSvg(seedText) {
    const size = 21;
    let hash = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      hash ^= seedText.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const cells = [];
    function isFinder(r, c) {
      const inTL = r < 7 && c < 7;
      const inTR = r < 7 && c >= size - 7;
      const inBL = r >= size - 7 && c < 7;
      return inTL || inTR || inBL;
    }
    function finderFilled(r, c) {
      const lr = r >= size - 7 ? r - (size - 7) : r;
      const lc = c >= size - 7 ? c - (size - 7) : c;
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
      return false;
    }
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        let on = false;
        if (isFinder(r, c)) {
          on = finderFilled(r, c);
        } else if (r === 7 || c === 7) {
          on = false;
        } else {
          hash ^= (r * 31 + c * 17);
          hash = Math.imul(hash, 16777619);
          on = ((hash >>> 0) % 10) < 5;
        }
        if (on) {
          cells.push('<rect x="' + c + '" y="' + r + '" width="1" height="1" fill="#1E130D"/>');
        }
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 23 23" role="img" aria-label="QR Code ilustrativo">' +
      '<rect x="-1" y="-1" width="23" height="23" fill="#FFFFFF"/>' +
      cells.join("") +
      "</svg>";
  }

  function formatMesa(code) {
    if (!code) return "Escolher mesa/cadeira";
    const up = String(code).trim().toUpperCase();
    const match = CFG.mesasPreset.find(function (m) { return m.id === up; });
    if (match) return match.label;
    if (/^A\d+$/i.test(up)) return "Mesa " + up + " · Pé na areia";
    if (/^O\d+$/i.test(up)) return "Mesa " + up + " · Orla";
    return "Mesa/Cadeira " + up;
  }

  function formatMoney(val) {
    return "R$ " + Number(val || 0).toFixed(2).replace(".", ",");
  }

  window.LUAU_STORE = {
    loadState: loadState,
    saveState: saveState,
    resetAll: function () {
      const fresh = createInitialState();
      saveState(fresh);
      clearMyOrderIds();
      return fresh;
    },
    getPref: getPref,
    setPref: setPref,
    getMyOrderIds: getMyOrderIds,
    pushMyOrderId: pushMyOrderId,
    buildDemoPixCode: buildDemoPixCode,
    createVisualQrSvg: createVisualQrSvg,
    formatMesa: formatMesa,
    formatMoney: formatMoney
  };
})();
