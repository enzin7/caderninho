# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Brownie Fiado: a mobile-first PWA for tracking credit ("fiado") sales of brownies and sending monthly charges over WhatsApp with a PIX "copia e cola" code. Next.js 16 (App Router, Server Actions), Prisma 6, Neon Postgres, Tailwind 4, deployed on Vercel. The UI, code comments and data are in Brazilian Portuguese; keep new user-facing text in pt-BR.

## Commands

```bash
cp .env.example .env   # fill DATABASE_URL, DATABASE_URL_UNPOOLED, APP_PASSWORD, AUTH_SECRET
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

- **Every action returns an `ActionResult`** (`lib/action.ts`: `{ ok, msg, kind?, redirectTo? }`, built with `success()`/`fail(msg, field?)`; pass `field` (the input `name`) so `ActionForm` focuses it and marks it red via `aria-invalid`), with a pt-BR message shown to the user as a toast (`components/Toaster.tsx`, mounted in the layout; trigger from client code with `toast()`/`toastResult()`). Validate input and return `fail("…")` instead of silently returning; wrap DB work in `attempt()` so exceptions become friendly messages. Actions don't call `redirect()` (except `login`): return `redirectTo` and the client navigates. Forms calling actions use `components/ActionForm.tsx` (not `<form action>`): it shows the toast, keeps the typed values on error, resets only with `resetOnSuccess`, and drives `Submit`'s pending state. Client code calling actions directly (`AddOrder`, `PayButton`) must `try/catch` (network failure → `OFFLINE_MSG`) and call `toastResult`.
- **All mutations live in `app/actions.ts`** (one `"use server"` file). Each action calls `refresh(customerId?)`, which revalidates `/`, `/cobranca`, `/financeiro`, `/relatorios` and the customer page. New actions that change orders or payments should call it too.
- **Pages are server components that query Prisma directly** (`lib/db.ts` exports the singleton `db`), and every page sets `export const dynamic = "force-dynamic"`. Client components in `components/` are small interactive pieces (cart, payment bottom sheet, search, "send next" WhatsApp flow).
- **Auth**: `proxy.ts` (Next 16's replacement for `middleware.ts`) checks the `bf_session` cookie against a SHA-256 of `APP_PASSWORD:AUTH_SECRET` (`lib/auth.ts`). If `APP_PASSWORD` is unset, the app is open. Exclude new public routes or assets in the `matcher`.
- **Settings** is a single row with `id = 1`; always read it through `getSettings()`, which creates the row if it doesn't exist.

### Domain rules (see `prisma/schema.prisma`)

- **All IDs are integers** (`Int @id @default(autoincrement())`), including foreign keys and `saleId`. Never use cuid/uuid/string IDs. Any ID coming from a form, URL param or client-called server action must go through `toId()` (`lib/format.ts`), which returns a positive integer or `null`; on `null`, return early (actions) or `notFound()` (pages).
- All money is stored as **integer cents**. Use `brl()` to display and `parsePrice()` to parse input (`lib/format.ts`).
- An `Order` is one product line. It snapshots `productName` and `unitPrice`, so price changes never alter old debts. Lines added together in one cart share a `saleId`, which is the `id` of the sale's first order (set in `addSale` via `createManyAndReturn` + `updateMany` in one transaction).
- Schema changes that alter existing columns on a database with data need a hand-written, data-preserving SQL script in `prisma/migracoes/`, run once with `npx prisma db execute --file <script> --schema prisma/schema.prisma` **before** deploying; then `npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma` must print an empty migration. Never use `db push --accept-data-loss` on production.
- `addSale(..., paidWith?)`: without `paidWith` the sale is fiado (open); with a `PaymentMethod` (e.g. `DINHEIRO`, chosen in the cart) it is born paid: one `Payment` for just those lines, dated at the sale date, in the same transaction.
- "Open debt" means orders with `paidAt = null`. `markPaid` settles **all** open orders of a customer in one `Payment` (with a `PaymentMethod`), inside a transaction. `undoPayment` reopens those orders and deletes the payment.
- Phone is **optional**: `""` = no WhatsApp, otherwise digits with country code (`55DDDNUMERO`). Validate form input with `checkPhone()` (`lib/format.ts`), which returns `{ phone }` or `{ error }` with a specific pt-BR explanation (missing DDD, too short/long, unknown DDD, mobile without the 9, letters) built from what was typed. Don't add HTML `pattern` to phone inputs: the browser's generic message would hide that explanation. Build links with `waLink()` (no phone opens WhatsApp's contact picker); show with `prettyPhone()` ("Sem WhatsApp").
- `Customer.type` is the customer's employment link ("Vínculo"): `ESTAGIARIO`, `JOVEM_APRENDIZ`, `CLT`, `SUPERVISOR` or `EXTERNO` (default). Labels and badge colors live in `CUSTOMER_TYPES` (`lib/format.ts`); validate input with `isCustomerType()`. It is required when creating a customer (`CustomerTypePicker`).
- `Expense` = money spent (ingredients, packaging, other), with a purchase `date` (backdatable via `dateOrNow()` in `actions.ts`, same rule as sales). Managed on `/despesas`; `/financeiro` shows the month's expenses and "Resultado" = received payments − expenses. Expense actions revalidate `/despesas` and `/financeiro`.
- `lib/billing.ts#getBills` builds each customer's charge: it groups open items, fills the message template placeholders (`{nome}`, `{itens}`, `{total}`, `{chave}`, `{pix}`) and builds the `wa.me` link.
- Charges go out as **two WhatsApp messages**: `wa.me` can only prefill one, so `{pix}` becomes `PIX_NEXT_NOTICE` in `Bill.message`, and `Bill.pix` (the bare copia-e-cola code) is copied to the clipboard by `components/SendBill.tsx` in the same tap that opens WhatsApp; the user sends the charge, then pastes and sends the code. All "send" buttons must use `SendBill`.
- `SendBill` calls `onSent` in a `setTimeout`: updating state synchronously inside the click re-renders "Enviar próximo" with the **next** customer's `href` before the browser navigates, which opened the wrong person's chat.
- `lib/pix.ts` generates the static BR Code (EMV fields and CRC16). `normalizePixKey` guesses the key type (email, random key, CPF, CNPJ or phone).

### Time zone

Month and day boundaries use Brasília time (fixed UTC-3, no DST) through `lib/month.ts` (`brtNow`, `brtDay`, `monthRange`). `/financeiro` and `/relatorios` take a `?m=YYYY-MM` query param. Backdated sales are stored at `T12:00:00-03:00`. Don't use plain `new Date()` for month or day logic.

### Styling

Tailwind 4 configured in CSS (`app/globals.css`): theme colors `choco`, `choco-light`, `cream` and component classes `.card`, `.btn`, `.btn-ghost`, `.btn-wa`, `.input`, `.label`. Reuse these instead of repeating utility strings. The layout is a narrow phone column (`max-w-lg`) with a fixed bottom `Nav`.

## Repo note

This folder has no git repo of its own. `git` resolves to a repository rooted at the user's home directory (`C:\Users\User`), so be careful with git commands here (status, add, commit).
