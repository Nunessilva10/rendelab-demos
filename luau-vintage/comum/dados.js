/* Luau Vintage · dados usados pelas duas versoes.
   Cardapio: cardapio do Instagram dele (print de 22/12/2026). Mudou preco ou item? E so mexer aqui.
   Para trocar a foto de um item: coloque a imagem em comum/img e aponte no campo "foto". */
window.LUAU = {
  pin: "1234",
  instagram: "luauvintageespetaria",
  pix: { chave: "demo@rendelab.com", nome: "LUAU VINTAGE DEMO", cidade: "PAULISTA" }, // chave FALSA de teste
  categorias: ["Espetinhos", "Caldinhos", "Bebidas"],
  icones: { Espetinhos: "cat-espeto.svg", Caldinhos: "cat-caldinho.svg", Bebidas: "cat-bebida.svg" },
  /* escolhas sem custo na ficha do item (versao B). Adicional pago so entra quando o Leandro passar os precos */
  opcoes: {
    Espetinhos: [],
    Caldinhos: ["Sem ovo de codorna", "Sem azeitona"],
    Bebidas: ["Copo com gelo", "Sem copo"]
  },
  menu: [
    { id: 1, cat: "Espetinhos", nome: "Espetinho de coração", preco: 10, foto: "espeto-coracao.jpg" },
    { id: 2, cat: "Espetinhos", nome: "Espetinho de frango", preco: 10, foto: "espeto-frango.jpg" },
    { id: 3, cat: "Espetinhos", nome: "Espetinho de queijo", preco: 10, foto: "espeto-queijo.jpg", destaque: true },
    { id: 4, cat: "Espetinhos", nome: "Espetinho misto", preco: 12, foto: "espeto-misto.jpg" },
    { id: 5, cat: "Espetinhos", nome: "Espetinho de carne", preco: 13, foto: "espeto-carne.jpg", destaque: true, opcoes: ["Ao ponto", "Bem passado"] },
    { id: 6, cat: "Espetinhos", nome: "Espetinho de carne de sol com queijo", preco: 15, foto: "espeto-carne-de-sol-queijo.jpg" },
    { id: 7, cat: "Espetinhos", nome: "Espetinho de carne com bacon", preco: 15, foto: "espeto-carne-bacon.jpg", opcoes: ["Ao ponto", "Bem passado"] },
    { id: 8, cat: "Espetinhos", nome: "Espetinho de frango com bacon", preco: 15, foto: "espeto-frango-bacon.jpg", destaque: true },
    { id: 9, cat: "Espetinhos", nome: "Pão de alho", preco: 6, foto: "pao-de-alho.jpg" },
    { id: 10, cat: "Caldinhos", nome: "Caldinho de camarão", preco: 13, foto: "caldinho-camarao.jpg", destaque: true, obs: "Acompanha camarão, ovo de codorna e azeitona" },
    { id: 11, cat: "Caldinhos", nome: "Caldinho de feijão", preco: 13, foto: "caldinho-feijao.jpg", obs: "Acompanha torresmo de charque suína, ovo de codorna e azeitona" },
    { id: 12, cat: "Bebidas", nome: "Guaraná Antarctica (lata)", preco: 7, foto: "lata-guarana.jpg" },
    { id: 13, cat: "Bebidas", nome: "Coca-Cola Zero (lata)", preco: 8, foto: "lata-cola-zero.jpg" },
    { id: 14, cat: "Bebidas", nome: "Fanta (lata)", preco: 7, foto: "lata-laranja.jpg" },
    { id: 15, cat: "Bebidas", nome: "Água sem gás", preco: 3 },
    { id: 16, cat: "Bebidas", nome: "Água com gás", preco: 4 },
    { id: 17, cat: "Bebidas", nome: "Coca-Cola 1 litro", preco: 15, foto: "garrafa-cola.jpg" },
    { id: 18, cat: "Bebidas", nome: "Guaraná Antarctica 1 litro", preco: 12 },
    { id: 19, cat: "Bebidas", nome: "H2O Limão", preco: 8 },
    { id: 20, cat: "Bebidas", nome: "H2O Limoneto", preco: 8 }
  ]
};
