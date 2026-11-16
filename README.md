# Brownie Fiado 🍫

Controle de vendas fiado + cobrança mensal via WhatsApp com PIX copia e cola.

**Stack:** Next.js 16 (App Router, Server Actions) · Prisma 6 · Neon Postgres · Tailwind 4 · Vercel

## Telas

- **Clientes** — busca instantânea (nome/telefone). Não achou → cadastra com nome + WhatsApp.
- **Cliente** — toca no produto, ajusta quantidade, "Adicionar". Lista do que está em aberto, botão Cobrar e ✓ Pago. Histórico.
- **Produtos** — cadastrar, editar preço, desativar.
- **Cobrança** — total a receber, botão "Enviar próximo" que abre o WhatsApp de cada cliente em sequência com a mensagem pronta (itens, total, chave PIX e copia e cola com o valor exato).
- **Config** — chave PIX, nome, cidade e template da mensagem.

## Deploy

1. Crie o banco no Neon (região São Paulo) e copie as URLs **pooled** e **direct**.
2. Suba o repo no GitHub e importe na Vercel.
3. Env vars na Vercel: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `APP_PASSWORD`, `AUTH_SECRET` (ver `.env.example`).
   - Dica: a integração Neon da Vercel cria `DATABASE_URL` e `DATABASE_URL_UNPOOLED` sozinha.
4. Deploy. O build roda `prisma db push`, então as tabelas são criadas automaticamente.
5. No celular: abrir o site → "Adicionar à tela inicial" → vira app.

## Local

```bash
cp .env.example .env   # preencher
npm i
npx prisma db push
npm run dev
```

## Notas

- Valores em centavos. Pedido guarda snapshot de nome/preço (mudar preço não altera dívidas antigas).
- "Pago" quita todos os pedidos em aberto do cliente.
- Telefone salvo como `55DDDNUMERO`.

## v2

- **Carrinho:** vários produtos num pedido só, com data retroativa opcional.
- **Pagamento com forma** (PIX / Dinheiro / Cartão / Outro) — bottom sheet ao tocar em ✓ Pago.
- **Financeiro:** recebido no mês, a receber, vendido, divisão por forma de pagamento, lista de pagamentos com estorno.
- **Relatórios:** vendido, unidades, pedidos, ticket médio, % recebido, gráfico por dia, ranking de produtos e clientes.
- Configurações no ⚙️ do canto superior direito.
