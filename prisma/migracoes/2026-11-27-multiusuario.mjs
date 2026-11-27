// Passa o app para multiusuário PRESERVANDO os dados. Cria a tabela "User" com duas contas:
//   id 1 = conta do desenvolvedor (começa vazia)
//   id 2 = conta de quem já usava o app: recebe TODOS os clientes, produtos, despesas e a configuração
// (Pedidos e pagamentos pertencem à conta pelo cliente.)
//
// Rodar UMA vez, ANTES do deploy que muda o schema:
//
//   DEV_EMAIL="..." DEV_PASSWORD="..." DEV_NAME="..." \
//   OWNER_EMAIL="..." OWNER_PASSWORD="..." OWNER_NAME="Nome do negócio" \
//     node --env-file=.env prisma/migracoes/2026-11-27-multiusuario.mjs
//   npx prisma db push          # cria o resto (custo do produto, categorias novas, chaves e índices)
//   npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma  # deve vir vazio
//
// Senhas com pelo menos 8 caracteres. Tudo roda numa transação: se algo falhar, nada é alterado.
// Recusa rodar duas vezes.
import { PrismaClient } from "@prisma/client";
import { randomBytes, scrypt } from "node:crypto";

// mesmo formato de lib/password.ts
async function hash(password) {
  const salt = randomBytes(16);
  const key = await new Promise((res, rej) =>
    scrypt(password.normalize("NFKC"), salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k))),
  );
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

async function account(prefix, fallbackName) {
  const email = String(process.env[`${prefix}_EMAIL`] ?? "")
    .trim()
    .toLowerCase();
  const password = String(process.env[`${prefix}_PASSWORD`] ?? "");
  const name = String(process.env[`${prefix}_NAME`] ?? "").trim() || fallbackName;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(`Defina ${prefix}_EMAIL com um e-mail válido.`);
  if (password.length < 8) throw new Error(`Defina ${prefix}_PASSWORD com pelo menos 8 caracteres.`);
  return { email, name, passwordHash: await hash(password) };
}

const dev = await account("DEV", "Meu caderninho");
const owner = await account("OWNER", "Meu negócio");
if (dev.email === owner.email) throw new Error("DEV_EMAIL e OWNER_EMAIL precisam ser diferentes.");

const OWNER_ID = 2; // dono dos dados que já existem

const db = new PrismaClient();
try {
  await db.$transaction(
    async (tx) => {
      const [{ exists }] = await tx.$queryRaw`SELECT to_regclass('"User"') IS NOT NULL AS exists`;
      if (exists) throw new Error('A tabela "User" já existe: migração já aplicada.');

      await tx.$executeRawUnsafe(`
        CREATE TABLE "User" (
          "id" SERIAL PRIMARY KEY,
          "email" TEXT NOT NULL,
          "name" TEXT NOT NULL,
          "passwordHash" TEXT NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`);
      await tx.$executeRawUnsafe(`CREATE UNIQUE INDEX "User_email_key" ON "User"("email")`);
      for (const [id, u] of [
        [1, dev],
        [OWNER_ID, owner],
      ])
        await tx.$executeRaw`
          INSERT INTO "User" ("id", "email", "name", "passwordHash") VALUES (${id}, ${u.email}, ${u.name}, ${u.passwordHash})`;
      // próximas contas criadas pelo cadastro começam no 3
      await tx.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('"User"', 'id'), 2)`);

      for (const table of ["Customer", "Product", "Expense", "Settings"]) {
        await tx.$executeRawUnsafe(`ALTER TABLE "${table}" ADD COLUMN "userId" INTEGER`);
        await tx.$executeRawUnsafe(`UPDATE "${table}" SET "userId" = $1`, OWNER_ID);
        await tx.$executeRawUnsafe(`ALTER TABLE "${table}" ALTER COLUMN "userId" SET NOT NULL`);
      }

      // Settings: deixa de ser a linha única id = 1 e passa a ser uma por conta (chave = userId)
      await tx.$executeRawUnsafe(`DELETE FROM "Settings" WHERE "id" <> 1`);
      await tx.$executeRawUnsafe(`ALTER TABLE "Settings" DROP CONSTRAINT "Settings_pkey"`);
      await tx.$executeRawUnsafe(`ALTER TABLE "Settings" DROP COLUMN "id"`);
      await tx.$executeRawUnsafe(`ALTER TABLE "Settings" ADD CONSTRAINT "Settings_pkey" PRIMARY KEY ("userId")`);

      const [c] = await tx.$queryRaw`SELECT
        (SELECT count(*)::int FROM "Customer") AS clientes,
        (SELECT count(*)::int FROM "Product") AS produtos,
        (SELECT count(*)::int FROM "Expense") AS despesas`;
      console.log(`Conta 1: ${dev.email} (vazia).`);
      console.log(
        `Conta ${OWNER_ID}: ${owner.email} com ${c.clientes} cliente(s), ${c.produtos} produto(s) e ${c.despesas} despesa(s).`,
      );
    },
    { timeout: 60_000 },
  );
  console.log("Pronto. Agora rode: npx prisma db push");
} finally {
  await db.$disconnect();
}
