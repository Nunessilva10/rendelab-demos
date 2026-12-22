/* ==========================================================================
   DADOS DO CARDAPIO · LUAU VINTAGE (VERSAO B - ELABORADA COM FOTOS)
   Todos os precos abaixo sao ilustrativos [CONFIRMAR] com o Leandro.
   Zero fotos de marcas reais. Imagens ilustrativas prontas para troca.
   ========================================================================== */

window.LUAU_CONFIG = {
  version: "B",
  storageKey: "luau_vintage_demo_vB",
  brandName: "Luau Vintage",
  brandSub: "Espetaria pé na areia · Orla do Janga, Paulista",
  hoursText: "Qua a Dom · 18h às 23h",
  demoPin: "1234",
  pixDemo: {
    chave: "demo@rendelab.com",
    nome: "LUAU VINTAGE DEMO",
    cidade: "PAULISTA"
  },
  statusLabelsDisplay: ["Recebido", "Em produção", "A caminho", "Entregue", "Cancelado"],
  mesasPreset: [
    { id: "A1", label: "Mesa A1 · Pé na areia" },
    { id: "A2", label: "Mesa A2 · Pé na areia" },
    { id: "A3", label: "Mesa A3 · Pé na areia" },
    { id: "A4", label: "Mesa A4 · Pé na areia" },
    { id: "A5", label: "Mesa A5 · Pé na areia" },
    { id: "O1", label: "Mesa O1 · Orla" },
    { id: "O2", label: "Mesa O2 · Orla" },
    { id: "O3", label: "Mesa O3 · Orla" },
    { id: "O4", label: "Mesa O4 · Orla" },
    { id: "O5", label: "Mesa O5 · Orla" }
  ],
  categories: [
    { id: "espetinhos", name: "Espetinhos", subtitle: "Assados na brasa na hora. Acompanham farofa e vinagrete." },
    { id: "porcoes", name: "Porções", subtitle: "Feitas na hora para compartilhar na mesa." },
    { id: "caldinhos", name: "Caldinhos", subtitle: "Servidos bem quentes com torradinha." },
    { id: "bebidas", name: "Bebidas", subtitle: "Geladas na medida para a brisa da praia." }
  ],
  /* Adicionais por toque na ficha do item (precos ilustrativos [CONFIRMAR]) */
  addonsByCat: {
    espetinhos: [
      { id: "ad-farofa", name: "Farofa extra da casa", price: 3.0 },
      { id: "ad-vinagrete", name: "Vinagrete extra", price: 3.0 },
      { id: "ad-alho", name: "Molho de alho artesanal", price: 3.0 },
      { id: "ad-coalho", name: "Queijo coalho gratinado", price: 5.0 },
      { id: "ad-pimenta", name: "Pimenta da casa", price: 0 }
    ],
    porcoes: [
      { id: "ad-farofa", name: "Farofa extra da casa", price: 3.0 },
      { id: "ad-molho", name: "Molho especial extra", price: 3.0 },
      { id: "ad-limao", name: "Porção de limão extra", price: 2.0 },
      { id: "ad-pimenta", name: "Pimenta da casa", price: 0 }
    ],
    caldinhos: [
      { id: "ad-torrada", name: "Torradinha extra", price: 2.0 },
      { id: "ad-bacon", name: "Bacon crocante extra", price: 4.0 },
      { id: "ad-ovo", name: "Ovo de codorna (3 un.)", price: 3.0 },
      { id: "ad-pimenta", name: "Pimenta da casa", price: 0 }
    ],
    bebidas: [
      { id: "ad-gelo", name: "Copo com gelo e limão", price: 2.0 },
      { id: "ad-sem-acucar", name: "Sem açúcar", price: 0 }
    ]
  },
  defaultMenu: [
    { id: "esp-picanha", cat: "espetinhos", name: "Picanha na brasa", desc: "Suculenta, sal grosso e ponto da casa", price: 15.0, soldOut: false, featured: true, img: "img/espeto-picanha.svg", isPhoto: true, confirmPrice: true },
    { id: "esp-frango-bacon", cat: "espetinhos", name: "Frango com bacon", desc: "Cubos de frango envolvidos em bacon dourado", price: 12.0, soldOut: false, featured: true, img: "img/espeto-frango-bacon.svg", isPhoto: true, confirmPrice: true },
    { id: "esp-coalho", cat: "espetinhos", name: "Queijo coalho com orégano", desc: "Tostado na brasa com orégano e toque de mel", price: 10.0, soldOut: false, featured: true, img: "img/espeto-queijo-coalho.svg", isPhoto: true, confirmPrice: true },
    { id: "esp-camarao", cat: "espetinhos", name: "Camarão na brasa", desc: "Na manteiga de alho, ervas e limão fresco", price: 18.0, soldOut: false, featured: true, img: "img/espeto-camarao.svg", isPhoto: true, confirmPrice: true },
    { id: "esp-alcatra", cat: "espetinhos", name: "Alcatra acebolada", desc: "Carne macia com cebola grelhada na brasa", price: 12.0, soldOut: false, featured: false, img: "img/cat-espeto.svg", isPhoto: false, confirmPrice: true },
    { id: "esp-coracao", cat: "espetinhos", name: "Coração de frango", desc: "Temperado na casa e bem douradinho", price: 11.0, soldOut: false, featured: false, img: "img/cat-espeto.svg", isPhoto: false, confirmPrice: true },
    { id: "esp-toscana", cat: "espetinhos", name: "Toscana artesanal", desc: "Linguiça suína bem assada", price: 10.0, soldOut: false, featured: false, img: "img/cat-espeto.svg", isPhoto: false, confirmPrice: true },
    { id: "esp-kafta", cat: "espetinhos", name: "Kafta temperada", desc: "Carne moída com ervas frescas na brasa", price: 12.0, soldOut: false, featured: false, img: "img/cat-espeto.svg", isPhoto: false, confirmPrice: true },

    { id: "por-macaxeira", cat: "porcoes", name: "Macaxeira frita com carne de sol", desc: "Porção generosa com cebola roxa", price: 36.0, soldOut: false, featured: false, img: "img/cat-porcao.svg", isPhoto: false, confirmPrice: true },
    { id: "por-batata", cat: "porcoes", name: "Batata frita crocante", desc: "Sequinha, acompanha molho da casa", price: 22.0, soldOut: false, featured: false, img: "img/cat-porcao.svg", isPhoto: false, confirmPrice: true },
    { id: "por-peixe", cat: "porcoes", name: "Isca de peixe", desc: "Empanada na hora com limão e molho", price: 38.0, soldOut: false, featured: false, img: "img/cat-porcao.svg", isPhoto: false, confirmPrice: true },
    { id: "por-pao-alho", cat: "porcoes", name: "Pão de alho na brasa (2 un.)", desc: "Recheado com creme de alho e queijo", price: 12.0, soldOut: false, featured: false, img: "img/cat-porcao.svg", isPhoto: false, confirmPrice: true },

    { id: "cal-feijao", cat: "caldinhos", name: "Caldinho de feijão", desc: "Com bacon crocante e cheiro-verde", price: 12.0, soldOut: false, featured: false, img: "img/cat-caldinho.svg", isPhoto: false, confirmPrice: true },
    { id: "cal-camarao", cat: "caldinhos", name: "Caldinho de camarão", desc: "Cremoso, receita praiana da casa", price: 16.0, soldOut: false, featured: false, img: "img/cat-caldinho.svg", isPhoto: false, confirmPrice: true },
    { id: "cal-sururu", cat: "caldinhos", name: "Caldinho de sururu", desc: "No leite de coco e coentro fresco", price: 15.0, soldOut: false, featured: false, img: "img/cat-caldinho.svg", isPhoto: false, confirmPrice: true },

    { id: "beb-caipirinha", cat: "bebidas", name: "Caipirinha de limão", desc: "Limão fresco, gelo e açúcar na medida", price: 16.0, soldOut: false, featured: false, img: "img/cat-bebida.svg", isPhoto: false, confirmPrice: true },
    { id: "beb-coco", cat: "bebidas", name: "Água de coco natural", desc: "Bem gelada no copo ou no coco", price: 8.0, soldOut: false, featured: false, img: "img/cat-bebida.svg", isPhoto: false, confirmPrice: true },
    { id: "beb-suco", cat: "bebidas", name: "Suco natural da fruta (300ml)", desc: "Acerola, cajá, maracujá ou limão", price: 10.0, soldOut: false, featured: false, img: "img/cat-bebida.svg", isPhoto: false, confirmPrice: true },
    { id: "beb-refri", cat: "bebidas", name: "Refrigerante lata (350ml)", desc: "Sabores variados, consultar na hora", price: 7.0, soldOut: false, featured: false, img: "img/cat-bebida.svg", isPhoto: false, confirmPrice: true },
    { id: "beb-agua", cat: "bebidas", name: "Água mineral (com ou sem gás)", desc: "Garrafa 500ml bem gelada", price: 5.0, soldOut: false, featured: false, img: "img/cat-bebida.svg", isPhoto: false, confirmPrice: true },
    { id: "beb-cerveja", cat: "bebidas", name: "Cerveja long neck (gelada)", desc: "Rótulos disponíveis no balcão", price: 12.0, soldOut: false, featured: false, img: "img/cat-bebida.svg", isPhoto: false, confirmPrice: true }
  ]
};
