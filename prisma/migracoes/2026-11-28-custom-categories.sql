-- Categorias personalizadas + bloqueio de conta
-- Rodar: npx prisma db execute --file prisma/migracoes/2026-11-28-custom-categories.sql --schema prisma/schema.prisma

-- 1. Converte enums para texto simples (mantém os valores existentes)
ALTER TABLE "Expense" ALTER COLUMN "category" TYPE TEXT USING "category"::TEXT;
ALTER TABLE "Customer" ALTER COLUMN "type"     TYPE TEXT USING "type"::TEXT;

-- 2. Remove os enum types antigos
DROP TYPE "ExpenseCategory";
DROP TYPE "CustomerType";

-- 3. Cria o novo enum para o tipo de categoria personalizada
CREATE TYPE "CategoryKind" AS ENUM ('EXPENSE', 'CUSTOMER_TYPE');

-- 4. Cria a tabela de categorias personalizadas
CREATE TABLE "CustomCategory" (
    "id"     SERIAL       NOT NULL,
    "userId" INTEGER      NOT NULL,
    "name"   TEXT         NOT NULL,
    "color"  TEXT         NOT NULL DEFAULT '#9A9A94',
    "kind"   "CategoryKind" NOT NULL,
    CONSTRAINT "CustomCategory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CustomCategory_userId_kind_idx" ON "CustomCategory"("userId", "kind");
ALTER TABLE "CustomCategory"
    ADD CONSTRAINT "CustomCategory_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- 5. Adiciona campo de bloqueio de conta
ALTER TABLE "User" ADD COLUMN "blocked" BOOLEAN NOT NULL DEFAULT false;
