# whatsapp-order-menu

> Mobile-first online menu that turns a customer's order into a ready-to-send WhatsApp message.
> No app install, no login, no backend. Demo data: a fictional pizzeria.

**Cardápio online (protótipo).** Página web onde o **cliente monta o pedido pelo celular** e envia pronto para o **WhatsApp da pizzaria**.
Não precisa instalar app, não tem login e (por enquanto) não tem servidor nem banco de dados.

É o complemento do [pizzaria-system](https://github.com/felipeponcee/pizzaria-system):

| | Quem usa | Onde roda |
|---|---|---|
| **pizzaria-system** | atendente, caixa, cozinha | PC da pizzaria (Windows) |
| **cardápio online (este)** | cliente final | navegador do celular, por um link |

## O que o protótipo já faz

- Cardápio com pizzas, bebidas e sobremesas, mostrando se a pizzaria está aberta e o tempo de entrega
- **Montador de pizza**: tamanho → até N sabores (meio a meio / 3 sabores) → borda → adicionais → observação
  - respeita as mesmas regras do sistema: máximo de sabores por tamanho, pizza que "não aceita meio a meio",
    sabor que não é vendido em certo tamanho, e cobrança pelo **sabor mais caro** (ou pela média)
- Sacola com quantidade, pedido mínimo e subtotal
- Finalização: entrega ou retirada, taxa por bairro, Pix / dinheiro (com troco) / cartão
- Lembra os dados do cliente no aparelho para o próximo pedido
- Mostra a mensagem pronta e abre o WhatsApp com o pedido formatado:

```
🍕 *Novo pedido — Pizzaria Bella Massa*

*1x Pizza Grande (8 fatias)* — R$ 71,90
   • ½ Calabresa
   • ½ Portuguesa
   • Borda: Catupiry
   • _Obs.: sem cebola_
*2x Coca-Cola 2L* — R$ 28,00

Subtotal: R$ 99,90
Taxa de entrega: R$ 7,00
*Total: R$ 106,90*

🛵 *Entrega*
Rua das Flores, 120 — apto 32
Bairro: Jardim América

👤 Maria Teste · (11) 98765-4321
💳 Pagamento: Dinheiro — troco para R$ 150,00 (devolver R$ 43,10)
```

## Como abrir

É só abrir o `index.html` no navegador (dois cliques já funciona).
Para testar no celular na mesma rede Wi-Fi:

```powershell
python -m http.server 8000
```

e acesse `http://IP-DO-PC:8000` no celular.

**Testar com o seu WhatsApp:** abra a página com `?whats=55DDDNUMERO`, por exemplo
`index.html?whats=5511987654321`. Sem isso, o WhatsApp abre e pergunta para quem enviar.

## Como mudar o cardápio

Tudo fica em [`js/cardapio.js`](js/cardapio.js): nome da pizzaria, WhatsApp, horários, bairros/taxas,
tamanhos, sabores, preços, bordas, adicionais e produtos. Valores em **centavos**.

O arquivo foi feito para espelhar as tabelas do sistema desktop, para a integração ser direta:

| `cardapio.js` | pizzaria-system (`src/models/catalog.py`) |
|---|---|
| `tamanhos` (`fatias`, `maxSabores`, `ordem`) | `Size` (`slices`, `max_flavors`, `sort_order`) |
| `sabores` + `precos[tamanhoId]` (`aceitaMeio`) | `Flavor` + `FlavorPrice` (`allows_half`) |
| `adicionais` (`tipo: "crust" \| "extra"`) | `Additional` (`kind`) |
| `categorias` / `produtos` | `Category` / `Product` |
| `regraMeioAMeio` | `HalfAndHalfRule` (`services/pricing.py`) |

## Para onde isso vai (proposta)

**Fase 1 — hoje (este protótipo).** Site estático, hospedagem grátis (GitHub Pages, Netlify, Vercel).
O pedido chega no WhatsApp e o atendente digita no sistema. Já dá para colocar em pizzarias reais e aprender com elas.

**Fase 2 — pedido cai direto no PC.** Um backend pequeno (ex.: Supabase/Firebase) funciona como "caixa de entrada":
o site grava o pedido lá, o pizzaria-system busca os pedidos novos, mostra na tela de Pedidos e imprime na cozinha.
O site já monta o pedido no formato que o `OrderService.create_order()` do sistema recebe
(`OrderIn` em `src/schemas/order.py`) — dá para ver no final do fluxo, em
*"Fase 2: como esse pedido chegaria no sistema do balcão"*:

```json
{
  "order_type": "delivery",
  "customer_name": "Maria Teste",
  "customer_phone": "(11) 98765-4321",
  "delivery_address": "Rua das Flores, 120 - apto 32 - Jardim América",
  "delivery_fee_cents": 700,
  "payment_method": "cash",
  "notes": "Troco para R$ 150,00",
  "items": [
    { "kind": "pizza", "quantity": 1, "size_id": 3, "flavor_ids": [2, 4], "additional_ids": [1], "notes": "sem cebola" },
    { "kind": "product", "quantity": 2, "product_id": 1, "notes": null }
  ]
}
```

Falta só o `created_by` (no sistema, seria um usuário fixo "Cardápio online").

**Fase 3 — cardápio publicado pelo sistema.** O pizzaria-system envia o cardápio (o mesmo cadastrado na tela
Produtos) para o backend, e este site lê de lá em vez do `cardapio.js`. Mudou o preço no balcão, mudou no site.
Também entra: pausar a loja/um sabor pelo sistema, status do pedido para o cliente, Pix com QR code.

## Tecnologia

HTML + CSS + JavaScript puro, sem dependências e sem build. Funciona offline depois de aberto,
em modo claro/escuro, e foi pensado primeiro para celular.

```
index.html        estrutura da página e das janelas
css/style.css     visual
js/cardapio.js    dados da pizzaria e do cardápio (editar aqui)
js/app.js         montador, sacola, finalização e mensagem do WhatsApp
```
