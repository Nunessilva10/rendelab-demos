/* Luau Vintage · dados usados pelas duas versoes.
   Cardapio: cardapio do Instagram dele (print de 22/12/2026). Mudou preco ou item? E so mexer aqui.
   Para trocar a foto de um item: coloque a imagem em comum/img e aponte no campo "foto". */
window.LUAU = {
  pin: "1234",
  instagram: "luauvintageespetaria",
  whats: "5581998255906",
  horario: { dias: [5, 6, 0], abre: 18, fecha: 23, curto: "sex a dom", texto: "Sexta a domingo, das 18h às 23h" },
  endereco: "Faixa de areia da Orla do Janga, Paulista, PE",
  recado: "Pode trazer seu vinho",
  mapa: "https://www.google.com/maps/dir/?api=1&destination=Orla+do+Janga,+Paulista+-+PE",
  pix: { chave: "demo@rendelab.com", nome: "LUAU VINTAGE DEMO", cidade: "PAULISTA" }, // chave FALSA de teste
  categorias: ["Espetinhos", "Caldinhos", "Bebidas"],
  icones: { Espetinhos: "cat-espeto.svg", Caldinhos: "cat-caldinho.svg", Bebidas: "cat-bebida.svg" },
  /* escolhas sem custo na ficha do item (versao B) */
  opcoes: {
    Espetinhos: [],
    Caldinhos: ["Sem ovo de codorna", "Sem azeitona"],
    Bebidas: ["Copo com gelo", "Sem copo"]
  },
  /* complementos da ficha do item. Nomes e PRECOS DE EXEMPLO: confirmar com o Leandro. O dono liga e desliga no painel */
  complementos: [
    { id: "farofa", nome: "Farofa extra", preco: 3, cats: ["Espetinhos"], on: true },
    { id: "vinagrete", nome: "Vinagrete", preco: 3, cats: ["Espetinhos"], on: true },
    { id: "alho", nome: "Molho de alho", preco: 3, cats: ["Espetinhos"], on: true },
    { id: "coalho", nome: "Queijo coalho", preco: 5, cats: ["Espetinhos"], on: true },
    { id: "torrada", nome: "Torradinha extra", preco: 2, cats: ["Caldinhos"], on: true },
    { id: "ovo", nome: "Ovo de codorna extra", preco: 3, cats: ["Caldinhos"], on: true },
    { id: "pimenta", nome: "Pimenta da casa", preco: 0, cats: ["Espetinhos", "Caldinhos"], on: true }
  ],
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
    { id: 15, cat: "Bebidas", nome: "Água sem gás", preco: 3, foto: "agua-sem-gas.jpg" },
    { id: 16, cat: "Bebidas", nome: "Água com gás", preco: 4, foto: "agua-com-gas.jpg" },
    { id: 17, cat: "Bebidas", nome: "Coca-Cola 1 litro", preco: 15, foto: "garrafa-cola.jpg" },
    { id: 18, cat: "Bebidas", nome: "Guaraná Antarctica 1 litro", preco: 12, foto: "garrafa-guarana.jpg" },
    { id: 19, cat: "Bebidas", nome: "H2O Limão", preco: 8, foto: "agua-limao.jpg" },
    { id: 20, cat: "Bebidas", nome: "H2O Limoneto", preco: 8, foto: "agua-limao-siciliano.jpg" }
  ]
};
