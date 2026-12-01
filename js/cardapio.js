/*
 * Dados da pizzaria e do cardápio.
 *
 * A estrutura espelha as tabelas do sistema desktop (pizzaria-system, src/models/catalog.py):
 *   tamanhos   -> Size        (nome, fatias, maxSabores, ordem)
 *   sabores    -> Flavor + FlavorPrice (preço por tamanho; aceitaMeio = allows_half)
 *   adicionais -> Additional  (tipo "crust" = borda, "extra" = adicional)
 *   categorias -> Category
 *   produtos   -> Product     (preço fixo: bebidas, sobremesas, combos)
 *
 * Todos os valores estão em CENTAVOS, como no sistema (3490 = R$ 34,90).
 * Na fase 2 este arquivo deixa de ser editado à mão: o sistema do PC publica o cardápio.
 */

window.PIZZARIA = {
  nome: "Pizzaria Bella Massa",
  slogan: "Massa artesanal e forno a lenha",
  // Número que recebe os pedidos: DDI + DDD + número, só dígitos (ex.: "5511987654321").
  // Vazio = o WhatsApp abre e pergunta para quem enviar (bom para demonstração).
  // Também dá para testar sem editar: abra a página com ?whats=5511987654321
  whatsapp: "",
  tempoEntrega: "40–60 min",
  tempoRetirada: "20–30 min",
  pedidoMinimoCents: 3000,
  // Mesma regra do sistema (HalfAndHalfRule): "highest" = cobra o sabor mais caro, "average" = média
  regraMeioAMeio: "highest",
  tamanhoPadraoId: 3,
  // 0 = domingo ... 6 = sábado. null = fechado no dia.
  horarios: {
    0: ["18:00", "23:30"],
    1: null,
    2: ["18:00", "23:00"],
    3: ["18:00", "23:00"],
    4: ["18:00", "23:00"],
    5: ["18:00", "23:59"],
    6: ["18:00", "23:59"],
  },
  // Protótipo: permite fazer pedido mesmo com a pizzaria fechada.
  modoDemo: true,
  bairros: [
    { nome: "Centro", taxaCents: 500 },
    { nome: "Jardim América", taxaCents: 700 },
    { nome: "Vila Nova", taxaCents: 700 },
    { nome: "Santa Cruz", taxaCents: 900 },
    { nome: "Parque das Flores", taxaCents: 1000 },
  ],
};

window.CARDAPIO = {
  tamanhos: [
    { id: 1, nome: "Broto", fatias: 4, maxSabores: 2, ordem: 1 },
    { id: 2, nome: "Média", fatias: 6, maxSabores: 2, ordem: 2 },
    { id: 3, nome: "Grande", fatias: 8, maxSabores: 2, ordem: 3 },
    { id: 4, nome: "Família", fatias: 12, maxSabores: 3, ordem: 4 },
  ],

  sabores: [
    { id: 1, nome: "Mussarela", emoji: "🧀", aceitaMeio: true,
      descricao: "Molho de tomate, mussarela e orégano.",
      precos: { 1: 3290, 2: 4290, 3: 5290, 4: 6990 } },
    { id: 2, nome: "Calabresa", emoji: "🌶️", aceitaMeio: true,
      descricao: "Calabresa fatiada, cebola e azeitonas.",
      precos: { 1: 3490, 2: 4490, 3: 5490, 4: 7190 } },
    { id: 3, nome: "Margherita", emoji: "🍅", aceitaMeio: true,
      descricao: "Mussarela, tomate fresco e manjericão.",
      precos: { 1: 3490, 2: 4590, 3: 5690, 4: 7390 } },
    { id: 4, nome: "Portuguesa", emoji: "🥚", aceitaMeio: true,
      descricao: "Presunto, ovos, cebola, ervilha e mussarela.",
      precos: { 1: 3790, 2: 4890, 3: 5990, 4: 7790 } },
    { id: 5, nome: "Frango com Catupiry", emoji: "🍗", aceitaMeio: true,
      descricao: "Frango desfiado temperado e Catupiry original.",
      precos: { 1: 3790, 2: 4890, 3: 5990, 4: 7790 } },
    { id: 6, nome: "Quatro Queijos", emoji: "🧀", aceitaMeio: true,
      descricao: "Mussarela, provolone, parmesão e gorgonzola.",
      precos: { 1: 3990, 2: 5190, 3: 6290, 4: 8190 } },
    { id: 7, nome: "Pepperoni", emoji: "🍕", aceitaMeio: true,
      descricao: "Pepperoni artesanal e mussarela.",
      precos: { 1: 3990, 2: 5190, 3: 6490, 4: 8390 } },
    { id: 8, nome: "Bacon com Milho", emoji: "🥓", aceitaMeio: true,
      descricao: "Bacon crocante, milho e mussarela.",
      precos: { 1: 3790, 2: 4890, 3: 5990, 4: 7790 } },
    { id: 9, nome: "Especial da Casa", emoji: "⭐", aceitaMeio: false,
      descricao: "Filé mignon, cebola caramelizada, rúcula e parmesão. Só inteira.",
      precos: { 2: 5990, 3: 7290, 4: 9490 } },
    { id: 10, nome: "Vegetariana", emoji: "🥦", aceitaMeio: true,
      descricao: "Brócolis, palmito, champignon e tomate.",
      precos: { 1: 3690, 2: 4790, 3: 5890, 4: 7590 } },
    { id: 11, nome: "Chocolate com Morango", emoji: "🍓", aceitaMeio: true,
      descricao: "Chocolate ao leite e morangos frescos.",
      precos: { 1: 3790, 2: 4890, 3: 5990, 4: 7790 } },
    { id: 12, nome: "Romeu e Julieta", emoji: "🍬", aceitaMeio: true,
      descricao: "Goiabada cremosa e mussarela.",
      precos: { 1: 3490, 2: 4590, 3: 5590, 4: 7290 } },
  ],

  adicionais: [
    { id: 1, nome: "Catupiry", tipo: "crust", precoCents: 1200 },
    { id: 2, nome: "Cheddar", tipo: "crust", precoCents: 1200 },
    { id: 3, nome: "Chocolate", tipo: "crust", precoCents: 1400 },
    { id: 4, nome: "Bacon extra", tipo: "extra", precoCents: 800 },
    { id: 5, nome: "Queijo extra", tipo: "extra", precoCents: 700 },
    { id: 6, nome: "Azeitona", tipo: "extra", precoCents: 400 },
    { id: 7, nome: "Ovo", tipo: "extra", precoCents: 400 },
  ],

  categorias: [
    { id: 1, nome: "Bebidas" },
    { id: 2, nome: "Sobremesas" },
  ],

  produtos: [
    { id: 1, categoriaId: 1, nome: "Coca-Cola 2L", descricao: null, precoCents: 1400, emoji: "🥤" },
    { id: 2, categoriaId: 1, nome: "Guaraná Antarctica 2L", descricao: null, precoCents: 1200, emoji: "🥤" },
    { id: 3, categoriaId: 1, nome: "Coca-Cola lata 350ml", descricao: null, precoCents: 600, emoji: "🥫" },
    { id: 4, categoriaId: 1, nome: "Suco natural 500ml", descricao: "Laranja, limão ou maracujá.", precoCents: 900, emoji: "🧃" },
    { id: 5, categoriaId: 1, nome: "Água mineral 500ml", descricao: "Com ou sem gás.", precoCents: 400, emoji: "💧" },
    { id: 6, categoriaId: 2, nome: "Brownie", descricao: "Com nozes, porção individual.", precoCents: 1200, emoji: "🍫" },
    { id: 7, categoriaId: 2, nome: "Pudim de leite", descricao: "Fatia generosa.", precoCents: 900, emoji: "🍮" },
  ],
};
