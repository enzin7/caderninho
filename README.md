# Caderninho

PWA mobile-first para controle de fiado: anote vendas em dois toques e cobre no fim do mês pelo WhatsApp com PIX copia e cola no valor exato. Multi-conta — cada negócio tem seus próprios clientes, produtos e despesas.

**Stack:** Next.js 16 · Prisma 6 · Neon Postgres · Tailwind 4 · Vercel

---

## Funcionalidades

**Clientes**

- Cadastro com nome, WhatsApp, endereço e vínculo (estagiário, CLT, etc.)
- Vínculo customizável: crie suas próprias categorias além das padrão
- Busca por nome ou telefone
- Resumo do saldo devedor na listagem

**Pedidos & Pagamentos**

- Novo pedido direto no perfil do cliente, com carrinho de múltiplos produtos
- Venda fiado ou pago na hora (escolha a forma de pagamento no carrinho)
- Pagamento parcial: receba menos que o total — o crédito fica registrado e abate o saldo
- Estorno de pagamento reabre os pedidos

**Cobrança**

- Fechamento do mês: "Enviar próxima" percorre cada cliente em sequência
- Abre o WhatsApp com a mensagem preenchida e copia o código PIX automaticamente
- Filtro pendentes / enviadas

**Despesas**

- Lançamento de gastos por categoria (ingredientes, embalagem, luz/gás, entrega, outros)
- Categorias customizáveis: crie suas próprias categorias
- Lucro do mês = recebido − despesas

**Financeiro**

- Resumo: recebido, despesas, lucro, formas de pagamento, vendas por dia, mais vendidos, quem mais comprou
- Navegação por mês

**Configurações**

- Nome do negócio, chave PIX, mensagem de cobrança personalizada

**Conta & Segurança**

- Cadastro por e-mail e senha
- Sessão stateless assinada com HMAC
- Bloqueio de conta pelo administrador (redireciona para mensagem de suspensão)

---

## Deploy

1. Crie um banco no **Neon** (região São Paulo) e copie as URLs pooled e direct.
2. Importe o repositório na **Vercel**.
3. Configure as env vars na Vercel:

   | Variável                | Descrição                                  |
   | ----------------------- | ------------------------------------------ |
   | `DATABASE_URL`          | URL pooled do Neon                         |
   | `DATABASE_URL_UNPOOLED` | URL direct do Neon                         |
   | `AUTH_SECRET`           | String aleatória longa (segredo do cookie) |

4. Faça o deploy. O build roda `prisma db push` e cria as tabelas automaticamente.
5. No celular: abrir o site → "Adicionar à tela inicial".

---

## Desenvolvimento local

```bash
cp .env.example .env   # preencher com as URLs do Neon e AUTH_SECRET
npm i
npx prisma db push
npm run dev
```

---

## Notas técnicas

- Valores armazenados em **centavos** (inteiros). Campos de valor usam máscara cents-first: digitar `1250` exibe `12,50`.
- Pedido guarda snapshot de nome e preço do produto — mudar o preço não altera dívidas antigas.
- Pagamento parcial: `Payment` sem ordens vinculadas = crédito não aplicado; saldo exibido = total aberto − créditos.
- Cobrança vai em **duas mensagens** no WhatsApp: a mensagem formatada + o código PIX (copiado para a área de transferência no mesmo toque).
- Schema changes que alteram dados existentes exigem script em `prisma/migracoes/` rodado no Neon antes do deploy.
