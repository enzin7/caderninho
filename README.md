# Caderninho

O caderninho do fiado, no celular: anote vendas em dois toques e cobre no fim do mês pelo WhatsApp com PIX copia e cola no valor exato. Cada pessoa cria a sua conta (e-mail e senha) e tem os seus próprios clientes, produtos e despesas.

**Stack:** Next.js 16 (App Router, Server Actions) · Prisma 6 · Neon Postgres · Tailwind 4 · Vercel

## Telas

- **Entrar / Criar conta** — e-mail e senha.
- **Clientes** — busca (nome/telefone), total a receber, quantos estão devendo. Botão "Novo cliente".
- **Cliente** — quanto deve, Cobrar (WhatsApp) e Recebi (forma de pagamento). Novo pedido tocando nos produtos, com data e "fiado ou pago na hora". Itens em aberto, pagamentos, editar.
- **Cobrança** — fechamento do mês: "Enviar próxima" abre o WhatsApp de cada cliente em sequência, com o código PIX já copiado. Filtro pendentes/enviadas.
- **Produtos** — preço, custo por unidade e margem de lucro; ativar/desativar.
- **Financeiro** — Resumo (recebido, despesas, lucro, formas de pagamento, vendas por dia, mais vendidos, quem mais comprou, estorno) e Despesas (por categoria, nova despesa).
- **Configurações** — nome do negócio, chave PIX, mensagem de cobrança, sair.

## Deploy

1. Banco no Neon (região São Paulo): copie as URLs **pooled** e **direct**.
2. Importe o repositório na Vercel.
3. Env vars na Vercel: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `AUTH_SECRET` (ver `.env.example`).
4. Deploy. O build roda `prisma db push`, que cria/atualiza as tabelas.
5. No celular: abrir o site → "Adicionar à tela inicial".

## Local

```bash
cp .env.example .env   # preencher
npm i
npx prisma db push
npm run dev
```

## Notas

- Valores em centavos. Pedido guarda snapshot de nome/preço (mudar preço não altera dívidas antigas).
- "Recebi" quita todos os pedidos em aberto do cliente.
- Telefone salvo como `55DDDNUMERO` (opcional).
