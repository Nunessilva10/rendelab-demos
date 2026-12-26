/* Ícones SVG padronizados (traço 2px consistente, sem depender de emojis em controles) */

const ico = (function () {
  const base = (body, size = 20, cls = "") =>
    `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

  const paths = {
    flame: `<path d="M12 3c.5 3-2 4.8-2 7.5 0 1.4 1 2.5 2.3 2.5 1.7 0 2.7-1.4 2.7-3 0-1-.3-2-.8-2.8 2.4 1.6 4.3 4.3 4.3 7.3A6.5 6.5 0 0 1 12 21a6.5 6.5 0 0 1-6.5-6.5C5.5 9.8 8.7 6.3 12 3z"/>`,
    droplet: `<path d="M12 2.7C12 2.7 6 9.5 6 14a6 6 0 0 0 12 0c0-4.5-6-11.3-6-11.3z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>`,
    cart: `<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h2.2l2.3 11.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.4-1.1L21 8H6.5"/>`,
    plus: `<path d="M12 5v14M5 12h14"/>`,
    minus: `<path d="M5 12h14"/>`,
    trash: `<path d="M3 6h18M8 6V4h8v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14"/>`,
    pin: `<path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 1 1 13 0c0 5.3-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.2"/>`,
    home: `<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/>`,
    briefcase: `<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>`,
    clock: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>`,
    calendar: `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>`,
    check: `<path d="M5 12.5l4.5 4.5L19 7.5"/>`,
    checkCircle: `<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.8-5"/>`,
    x: `<path d="M18 6L6 18M6 6l12 12"/>`,
    chevronRight: `<path d="M9 6l6 6-6 6"/>`,
    chevronLeft: `<path d="M15 6l-6 6 6 6"/>`,
    whatsapp: `<path d="M20.5 11.7a8.5 8.5 0 0 1-12.5 7.5L3.5 20.5l1.4-4.3A8.5 8.5 0 1 1 20.5 11.7z"/><path d="M9.5 8.8c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.8 1.9c.1.2 0 .5-.1.6l-.5.6c-.1.1-.2.3-.1.5.4.8 1.3 1.7 2.2 2.1.2.1.4 0 .5-.1l.6-.7c.2-.2.4-.2.6-.1l1.8.8c.2.1.4.3.4.5v.5c0 .7-.5 1.2-1.2 1.3-1.4.2-3.5-.5-5.2-2.2-1.7-1.7-2.4-3.7-2.2-5.1.1-.6.5-1 .8-1.2z"/>`,
    bike: `<circle cx="5.5" cy="17" r="3.2"/><circle cx="18.5" cy="17" r="3.2"/><path d="M8.7 17h4.8l2.4-6.2L14 6.5h2.8"/><path d="M15.9 10.8l1.6 3"/><path d="M3.5 11h6.2l3.2 3"/><path d="M4 7.5h5V11H4z"/>`,
    map: `<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/>`,
    navigation: `<polygon points="3 11 22 2 13 21 11 13 3 11"/>`,
    store: `<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>`,
    bell: `<path d="M18 8a6 6 0 1 0-12 0c0 7-3 8.5-3 8.5h18S18 15 18 8"/><path d="M13.7 20a2 2 0 0 1-3.4 0"/>`,
    bellOff: `<path d="M13.7 20a2 2 0 0 1-3.4 0"/><path d="M18.6 13A17.9 17.9 0 0 1 18 8A6 6 0 0 0 9.4 2.6"/><path d="M6.3 6.3A6 6 0 0 0 6 8c0 7-3 8.5-3 8.5h13.5"/><path d="M2 2l20 20"/>`,
    history: `<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>`,
    repeat: `<path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>`,
    star: `<polygon points="12 2.5 15 8.6 21.7 9.6 16.8 14.3 18 21 12 17.8 6 21 7.2 14.3 2.3 9.6 9 8.6 12 2.5"/>`,
    starFilled: `<polygon points="12 2.5 15 8.6 21.7 9.6 16.8 14.3 18 21 12 17.8 6 21 7.2 14.3 2.3 9.6 9 8.6 12 2.5" fill="currentColor"/>`,
    cash: `<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9h.01M18 15h.01"/>`,
    pix: `<rect x="7" y="7" width="10" height="10" rx="2" transform="rotate(45 12 12)"/><path d="M9.5 9.5l5 5M14.5 9.5l-5 5"/>`,
    card: `<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M2.5 10h19M6.5 14.5h4"/>`,
    sliders: `<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>`,
    user: `<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>`,
    external: `<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6"/><path d="M10 14L21 3"/>`,
    refresh: `<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>`,
    phone: `<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6.1 6.1l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>`,
    package: `<path d="M12 2L3 7v10l9 5 9-5V7l-9-5z"/><path d="M3 7l9 5 9-5M12 12v10"/>`,
    info: `<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.01"/>`,
    mais: `<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>`,
    sacola: `<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>`,
    recibo: `<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6"/>`,
    botijao: `<rect x="5.5" y="8" width="13" height="12.5" rx="4.5"/><path d="M8.5 8V4.5h7V8M12 4.5V7M5.5 13.5h13"/>`,
    escudo: `<path d="M12 3l7.5 3v5.5c0 4.6-3.1 8-7.5 9.5-4.4-1.5-7.5-4.9-7.5-9.5V6L12 3z"/><path d="M9 12l2.2 2.2L15.3 10"/>`,
    presente: `<rect x="3.5" y="8" width="17" height="4.5" rx="1.5"/><path d="M5 12.5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6.5M12 8v13"/><path d="M12 8C10 8 7.5 7.4 7.5 5.300A2.200 2.200 0 0 1 9.700 3C11.500 3 12 5.500 12 8c0-2.500.500-5 2.300-5a2.200 2.200 0 0 1 2.200 2.300C16.500 7.400 14 8 12 8z"/>`,
    cupom: `<path d="M4 6h16a1 1 0 0 1 1 1v2.500a2.500 2.500 0 0 0 0 5V17a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2.500a2.500 2.500 0 0 0 0-5V7a1 1 0 0 1 1-1z"/><path d="M9.500 14.500l5-5M9.700 9.700h.01M14.300 14.300h.01"/>`,
    sair: `<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>`,
    filtro: `<path d="M4 6h16M7 12h10M10 18h4"/>`,
    lapis: `<path d="M4 20l1-4L16.500 4.500a2.100 2.100 0 0 1 3 3L8 19l-4 1z"/>`,
    copiar: `<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>`,
    amigos: `<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20a6.500 6.500 0 0 1 13 0M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500a6.500 6.500 0 0 1 3.500 5.500"/>`,
    grid: `<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>`
  };

  function get(name, size = 20, cls = "") {
    return base(paths[name] || "", size, cls);
  }

  return get;
})();
