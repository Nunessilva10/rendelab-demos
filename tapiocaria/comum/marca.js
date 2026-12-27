/* TUDO QUE MUDA DE UM CLIENTE PARA OUTRO FICA AQUI (mais as fotos em comum/img, as cores no topo do estilo.css e o cardapio, que vem do banco).
   Campo vazio ("") some da tela sozinho. */
window.MARCA = {
  chave: "tapiocaria",                 // nome curto, sem espaco: separa os dados deste app no celular e aponta para a funcao do servidor
  nome: "Tapiocaria", sub: "Demonstração",
  instagram: "", whats: "", google: "",   // google: link direto de avaliacao que o dono pega em "Pedir avaliacoes"
  ponto: null, lugar: "", endereco: "", recado: "",
  demo: true,                          // mostra o aviso de demonstracao no rodape
  balcao: true,                        // true: senha e retirada no balcao, com a etapa "Pronto". Este banco e so de balcao. Para cliente com mesa, partir do modelo de mesa
  conta: true,                         // aba Conta: cartao fidelidade e cupons (o dono liga e desliga cada um no painel)
  garcom: false,                       // aba para chamar o garcom
  monte: "Monte a sua",                // categoria que vira cartao de destaque e exige escolher o recheio
  tira: /^(Rendada|Tradicional|Omelete) (de|do|da) /i,   // tira o comeco repetido dentro de cada secao
  corta: 8,                            // quantos itens mostrar por secao antes do "ver todas"
  horas: [7, 9, 11, 13, 15, 17],       // faixas do grafico de vendas do dia
  demora: [10, 20],                    // minutos de espera para o painel ficar amarelo e vermelho
  frases: {
    "Rendadas salgadas": "Massa fininha e crocante, com bordas de renda.",
    "Tradicionais salgadas": "A clássica de goma, macia e quentinha.",
    "Rendadas doces": "Massa rendada com recheio doce.",
    "Tradicionais doces": "A clássica de goma, com recheio doce.",
    "Light": "Recheios mais leves na massa rendada.",
    "Omeletes": "Feitos na hora."
  },
  termos: ["Frango", "Charque", "Carne de sol", "Camarão", "Calabresa", "Queijo", "Bacon", "Presunto", "Nutella", "Coco", "Banana", "Catupiry", "Cheddar", "Cream cheese", "Café", "Suco", "Água", "Refrigerante"],
  dica: "frango, charque ou o número do cardápio"
};
