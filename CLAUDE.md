# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Caderninho: a mobile-first, multi-account PWA for tracking credit ("fiado") sales and sending monthly charges over WhatsApp with a PIX "copia e cola" code. Each account (`User`) has its own customers, products, expenses and settings. Next.js 16 (App Router, Server Actions), Prisma 6, Neon Postgres, Tailwind 4, deployed on Vercel. The UI, code comments and data are in Brazilian Portuguese; keep new user-facing text in pt-BR.

## Commands

```bash
cp .env.example .env   # fill DATABASE_URL, DATABASE_URL_UNPOOLED, AUTH_SECRET
npm i                  # postinstall runs `prisma generate`
npx prisma db push     # sync schema to DB (no migrations folder; schema is pushed directly)
npm run dev
npx tsc --noEmit       # type check
npm run lint           # ESLint 9 flat config (eslint.config.mjs, eslint-config-next)
npm run format         # Prettier (printWidth 120); `npm run format:check` to only check
npx next build         # compile check without touching the DB
```

- `npm run build` runs `prisma db push` **against the DB in DATABASE_URL** before `next build`. Don't run it locally against the production database by accident.
- There is no test suite.
- `package.json#allowScripts` approves Prisma's install scripts **pinned to 6.19.3**. When upgrading Prisma, re-run `npm approve-scripts @prisma/client @prisma/engines prisma` (and drop the old entries), or npm warns and skips them.
- `vercel.json` wraps Vercel's install/build commands in `env -u npm_config_cache_dir ...`: Vercel sets that variable, which npm doesn't recognize (it ignores it and prints `Unknown env config "cache-dir"`). Unsetting it changes nothing else.
- ESLint is v10. `package.json#overrides` forces `eslint-plugin-react`, `-import` and `-jsx-a11y` (whose peer range still stops at v9) to use it; they work fine. Remove an override once that plugin declares v10 support.
- After editing `prisma/schema.prisma`, run `npx prisma db push` (it also regenerates the client).

## Architecture

- **Every action returns an `ActionResult`** (`lib/action.ts`: `{ ok, msg, kind?, redirectTo?, field?, data? }`, built with `success()`/`fail(msg, field?)`; pass `field` (the input `name`) so `ActionForm` focuses it and marks it red via `aria-invalid`; `data` carries a payload back to the client when needed, e.g. a newly-created `CustomCategory`), with a pt-BR message shown to the user as a toast (`components/Toaster.tsx`, mounted in the layout; trigger from client code with `toast()`/`toastResult()`). Validate input and return `fail("…")` instead of silently returning; wrap DB work in `attempt()` so exceptions become friendly messages. Actions never call `redirect()` (not even `login`/`signup`): return `redirectTo` and the client navigates. Forms calling actions use `components/ActionForm.tsx` (not `<form action>`): it shows the toast, keeps the typed values on error, resets only with `resetOnSuccess`, and drives `Submit`'s pending state. Client code calling actions directly (`AddOrder`, `PayButton`) must `try/catch` (network failure → `OFFLINE_MSG`) and call `toastResult`.
- **All mutations live in `app/actions.ts`** (one `"use server"` file). Each action calls `refresh(customerId?)`, which revalidates `/`, `/cobranca`, `/financeiro`, `/produtos` and the customer page. New actions that change orders or payments should call it too.
- **Pages are server components that query Prisma directly** (`lib/db.ts` exports the singleton `db`), and every page sets `export const dynamic = "force-dynamic"`. Client components in `components/` are small interactive pieces (cart, payment bottom sheet, search, "send next" WhatsApp flow).
- **Accounts & auth**: sign up at `/cadastro`, log in at `/login` with e-mail + password (scrypt hash, `lib/password.ts`; e-mails stored lowercase). The session is a stateless `cd_session` cookie `userId.expires.HMAC` signed with `AUTH_SECRET` (`lib/session.ts`, Web Crypto so it also runs in `proxy.ts`). `proxy.ts` (Next 16's replacement for `middleware.ts`) sends visitors without a valid cookie to `/login` and logged-in users away from `/login`/`/cadastro`; list new public routes in its `PUBLIC` and assets in the `matcher`. `User.blocked` suspends an account: `login()` refuses with a suspension message; `requireUser()` (`lib/auth.ts`) checks the flag on every page load, deletes the cookie, and redirects to `/login?suspensa=1`; the login page shows a suspension banner when that param is present.
- **Every query is scoped to the logged-in account.** Pages call `requireUser()` (`lib/auth.ts`) and filter by `userId`; actions run inside `asUser(uid => …)` (in `actions.ts`; it also wraps `attempt()`). `Customer`, `Product` and `Expense` have `userId`; `Order` and `Payment` belong to the account through their customer, so filter them with `customer: { userId }`. Never load or change a record by `id` alone: use `findFirst({ where: { id, userId } })` / `updateMany({ where: { id, userId } })`.
- **Settings** is one row per account (`userId` is the key); always read it through `getSettings(userId)`, which creates it if missing. The business name lives in `User.name`.

### Domain rules (see `prisma/schema.prisma`)

- **All IDs are integers** (`Int @id @default(autoincrement())`), including foreign keys and `saleId`. Never use cuid/uuid/string IDs. Any ID coming from a form, URL param or client-called server action must go through `toId()` (`lib/format.ts`), which returns a positive integer or `null`; on `null`, return early (actions) or `notFound()` (pages).
- All money is stored as **integer cents**. Use `brl()` to display and `parsePrice()` to parse input (`lib/format.ts`). Numeric inputs use a cents-first mask: `maskCurrency(raw)` extracts only digits and treats the result as an integer number of cents, so typing `1250` shows `12,50` — no comma needed.
- An `Order` is one product line. It snapshots `productName` and `unitPrice`, so price changes never alter old debts. Lines added together in one cart share a `saleId`, which is the `id` of the sale's first order (set in `addSale` via `createManyAndReturn` + `updateMany` in one transaction).
- Schema changes that alter existing columns on a database with data need a hand-written, data-preserving script in `prisma/migracoes/` (SQL, or a Node `.mjs` when it needs inputs, like `2026-11-27-multiusuario.mjs`), run once **in the Neon console** before deploying. When dropping Postgres enum types, always `DROP DEFAULT` on the column first, then `DROP TYPE`, then `SET DEFAULT` back — otherwise Postgres refuses because the default expression still references the enum. After the manual SQL, `npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma` should print an empty migration. The build script uses `prisma db push --accept-data-loss` to reconcile any residual drift.
- `addSale(..., paidWith?)`: without `paidWith` the sale is fiado (open); with a `PaymentMethod` (e.g. `DINHEIRO`, chosen in the cart) it is born paid: one `Payment` for just those lines, dated at the sale date, in the same transaction.
- "Open debt" means orders with `paidAt = null`. `markPaid` settles open orders in one `Payment` (with a `PaymentMethod`), inside a transaction. **Partial payment**: if the amount is less than the net balance, `markPaid` creates a `Payment` with `orders: []` (no linked orders) — an unapplied credit. `lib/billing.ts` subtracts these credits from the open total; `getBills` skips customers whose net balance is zero. `undoPayment` reopens the linked orders (or just deletes the payment if it was a partial credit).
- Phone is **optional**: `""` = no WhatsApp, otherwise digits with country code (`55DDDNUMERO`). Validate form input with `checkPhone()` (`lib/format.ts`), which returns `{ phone }` or `{ error }` with a specific pt-BR explanation (missing DDD, too short/long, unknown DDD, mobile without the 9, letters) built from what was typed. Don't add HTML `pattern` to phone inputs: the browser's generic message would hide that explanation. Build links with `waLink()` (no phone opens WhatsApp's contact picker); show with `prettyPhone()` ("Sem WhatsApp").
- `Customer.type` is the customer's employment link ("Vínculo"), stored as a plain `String`. System values: `ESTAGIARIO`, `JOVEM_APRENDIZ`, `CLT`, `SUPERVISOR`, `EXTERNO` (default). Custom values: `"c:{id}"` where `id` is a `CustomCategory.id` with `kind = CUSTOMER_TYPE`. Labels and badge colors live in `CUSTOMER_TYPES` (`lib/format.ts`); `getCustomerTypeInfo(value, customs)` resolves both system and custom values. The picker component is `CategoryPicker` (bottom sheet, reused for both kinds), wrapped by `CustomerTypePicker`. `Customer` also has `address String @default("")`.
- `Expense.category` is a plain `String` (was an enum). System values: `INGREDIENTE`, `EMBALAGEM`, `ENERGIA`, `ENTREGA`, `OUTRO`. Custom values: `"c:{id}"` with `kind = EXPENSE`. Use `getExpenseCategoryInfo(value, customs)` to resolve the label and color. `CustomCategory` model: `id`, `userId`, `name`, `color` (hex, from a fixed palette), `kind` (`CategoryKind` enum: `EXPENSE | CUSTOMER_TYPE`). `addCustomCategory` and `deleteCustomCategory` actions manage them; delete is guarded against in-use categories. The `customCategoryId(value)` helper parses the `"c:{id}"` prefix. All fields accept both system strings and `"c:{id}"` — validate custom ones with a DB lookup in the action.
- `Expense` = money spent with an optional `method` (how it was paid) and a purchase `date` (backdatable via `dateOrNow()` in `actions.ts`). Listed on `/despesas`, created on `/despesas/nova`; "Lucro" = received payments − expenses. Expense actions revalidate `/despesas` and `/financeiro`.
- `Product.cost` (optional, cents per unit) drives the margin shown on Produtos; `margin()` in `lib/format.ts` computes it and its color. Products with sales can't be deleted (only deactivated).
- `lib/billing.ts#getBills(userId, customerId?)` builds each customer's charge: it groups open items, fills the message template placeholders (`{nome}`, `{itens}`, `{total}`, `{chave}`, `{pix}`) and builds the `wa.me` link.
- Charges go out as **two WhatsApp messages**: `wa.me` can only prefill one, so `{pix}` becomes `PIX_NEXT_NOTICE` in `Bill.message`, and `Bill.pix` (the bare copia-e-cola code) is copied to the clipboard by `components/SendBill.tsx` in the same tap that opens WhatsApp; the user sends the charge, then pastes and sends the code. All "send" buttons must use `SendBill`.
- `SendBill` calls `onSent` in a `setTimeout`: updating state synchronously inside the click re-renders "Enviar próximo" with the **next** customer's `href` before the browser navigates, which opened the wrong person's chat.
- `lib/pix.ts` generates the static BR Code (EMV fields and CRC16). `normalizePixKey` guesses the key type (email, random key, CPF, CNPJ or phone).

### Envios (opcional por conta)

- `Settings.shippingEnabled` liga o módulo (Config → "Faço envios"). Desligado, nada de envio aparece: nem a aba **Envios** (`Nav` recebe `shipping` do layout), nem campos de endereço, nem o botão **Entrega** do carrinho.
- `DeliveryMethod` (por conta, `kind`: `PICKUP | LOCAL | SHIPPING`) é criado com os padrões de `DEFAULT_METHODS` (`lib/shipping.ts`) na 1ª vez que o módulo é ligado; editado em `/config/envios` junto com CEP de origem, folga padrão, dias de lembrete e se pede nome completo / CPF-CNPJ.
- Um pedido com entrega é lançado por `addShippedSale` a partir de `/clientes/[id]/entrega?i=produto:qtd,...` (o carrinho manda os itens). Ele cria as `Order`s com o mesmo `saleId`, **o frete vira uma `Order` sem produto** (`productId = null`, `productName = "Frete · Correios"`) para entrar na dívida/cobrança, e um `Shipment` (`saleId` único) com forma, datas, status e o endereço copiado. O endereço também é salvo no cliente.
- Postar até = data de entrega − prazo do frete − folga (`postDay()` em `lib/shipping.ts`, sempre com dias "YYYY-MM-DD" em Brasília).
- `/envios` lista os `Shipment`s não postados/entregues/cancelados agrupados em Atrasado / Hoje / Esta semana / Próximas. `/envios/[id]/agenda` devolve um `.ics` com um alarme para cada dia de `Settings.reminderDays`.
- Linhas de frete (`productId = null`) ficam fora dos rankings de produto; qualquer código novo que agrupe por `productId` precisa tratar o `null`.

### Perfil, senha e aparência

- `/config/perfil` edita `User.ownerName`, `email`, `name` (nome da loja) e `city`. `/config/senha` usa `changePassword`, que grava `User.passwordChangedAt`: `requireUser()` encerra sessões emitidas antes disso (a sessão atual é reemitida).
- Tema: `User.theme` (`light | dark | system`) + cookie `cd_theme` (`lib/theme.ts`), lido no layout para pôr a classe `dark`/`system` no `<html>` sem piscar. As cores são variáveis CSS em `app/globals.css`; no escuro elas trocam em `html.dark` e em `html.system` com `prefers-color-scheme: dark`. Use os tokens (`bg-surface` em vez de `bg-white`, `text-on-accent` sobre `bg-accent`, `text-paper` sobre `bg-ink`, `bg-card-dark` para cards escuros de texto branco, `bg-danger-soft`, `bg-warn-soft`, `bg-bar`) e não cores fixas.

### Time zone

Month and day boundaries use Brasília time (fixed UTC-3, no DST) through `lib/month.ts` (`brtNow`, `brtDay`, `monthRange`). `/financeiro` and `/relatorios` take a `?m=YYYY-MM` query param. Backdated sales are stored at `T12:00:00-03:00`. Don't use plain `new Date()` for month or day logic.

### Styling

The UI follows the "caderninho" design (Claude Design canvas): paper background, near-black ink, one green accent, Inter + Inter Tight (`next/font`), stroke SVG icons from `components/Icons.tsx` (no emoji). Tailwind 4 is configured in CSS (`app/globals.css`): color tokens `paper`, `ink`, `ink-2`, `muted`, `faint`, `on-dark`, `line`, `line-2`, `subtle`, `segment`, `accent`, `accent-soft`, `warn`, `danger`, `surface`, `card-dark`, `on-accent`, `danger-soft`, `warn-soft`, `bar` (all switch in dark mode), font `font-display`, and component classes `.h1`, `.logo`, `.card`, `.card-dark`, `.btn` (green), `.btn-dark`, `.btn-ghost`, `.icon-btn`, `.fab`, `.input`, `.input-wrap` (input with an "R$" prefix), `.label`, `.section-title`, `.rows`, `.num` (tabular digits). Reuse these instead of repeating utility strings. Screens use `TopBar`/`BackBar`/`BottomBar` from `components/Header.tsx`. The layout is a narrow phone column (`max-w-lg`) with a fixed bottom `Nav` (Clientes, Cobrança, [Envios], Produtos, Financeiro); `Nav` hides itself on form screens that have their own `BottomBar` (see `hidden()` there).

## Repo note

This folder is its own git repository (remote `origin` on GitHub).
