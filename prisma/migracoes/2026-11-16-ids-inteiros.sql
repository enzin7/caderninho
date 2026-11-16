-- Converte os IDs (cuid, texto) de Customer, Product, Order e Payment para inteiros
-- com autoincrement, PRESERVANDO os dados e as ligações entre as tabelas.
-- Os números novos seguem a ordem de criação (o registro mais antigo vira 1).
-- Order.saleId (uuid) vira o id do primeiro pedido de cada venda.
--
-- Rodar UMA vez, antes do deploy que muda o schema:
--   npx prisma db execute --file prisma/migracoes/2026-11-16-ids-inteiros.sql --schema prisma/schema.prisma
-- Tudo roda numa transação: se algo falhar, nada é alterado.

BEGIN;

DO $$
BEGIN
  IF (SELECT data_type FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'Customer' AND column_name = 'id') = 'integer' THEN
    RAISE EXCEPTION 'IDs já são inteiros: migração já aplicada.';
  END IF;
END $$;

-- 1. novos ids, em ordem de criação
ALTER TABLE "Customer" ADD COLUMN "new_id" INTEGER;
UPDATE "Customer" t SET "new_id" = r.n
  FROM (SELECT "id", row_number() OVER (ORDER BY "createdAt", "id") AS n FROM "Customer") r WHERE t."id" = r."id";

ALTER TABLE "Product" ADD COLUMN "new_id" INTEGER;
UPDATE "Product" t SET "new_id" = r.n
  FROM (SELECT "id", row_number() OVER (ORDER BY "createdAt", "id") AS n FROM "Product") r WHERE t."id" = r."id";

ALTER TABLE "Payment" ADD COLUMN "new_id" INTEGER;
UPDATE "Payment" t SET "new_id" = r.n
  FROM (SELECT "id", row_number() OVER (ORDER BY "paidAt", "id") AS n FROM "Payment") r WHERE t."id" = r."id";

ALTER TABLE "Order" ADD COLUMN "new_id" INTEGER;
UPDATE "Order" t SET "new_id" = r.n
  FROM (SELECT "id", row_number() OVER (ORDER BY "createdAt", "id") AS n FROM "Order") r WHERE t."id" = r."id";

-- 2. chaves estrangeiras apontando para os ids novos
ALTER TABLE "Order" ADD COLUMN "new_customerId" INTEGER, ADD COLUMN "new_productId" INTEGER,
  ADD COLUMN "new_paymentId" INTEGER, ADD COLUMN "new_saleId" INTEGER;
UPDATE "Order" o SET "new_customerId" = c."new_id" FROM "Customer" c WHERE o."customerId" = c."id";
UPDATE "Order" o SET "new_productId" = p."new_id" FROM "Product" p WHERE o."productId" = p."id";
UPDATE "Order" o SET "new_paymentId" = p."new_id" FROM "Payment" p WHERE o."paymentId" = p."id";
UPDATE "Order" o SET "new_saleId" = s.first_id
  FROM (SELECT "saleId", min("new_id") AS first_id FROM "Order" WHERE "saleId" IS NOT NULL GROUP BY "saleId") s
  WHERE o."saleId" = s."saleId";

ALTER TABLE "Payment" ADD COLUMN "new_customerId" INTEGER;
UPDATE "Payment" p SET "new_customerId" = c."new_id" FROM "Customer" c WHERE p."customerId" = c."id";

-- 3. remove as constraints antigas e troca as colunas
ALTER TABLE "Order" DROP CONSTRAINT "Order_customerId_fkey", DROP CONSTRAINT "Order_productId_fkey",
  DROP CONSTRAINT "Order_paymentId_fkey";
ALTER TABLE "Payment" DROP CONSTRAINT "Payment_customerId_fkey";

ALTER TABLE "Order" DROP COLUMN "id", DROP COLUMN "customerId", DROP COLUMN "productId",
  DROP COLUMN "paymentId", DROP COLUMN "saleId";
ALTER TABLE "Order" RENAME COLUMN "new_id" TO "id";
ALTER TABLE "Order" RENAME COLUMN "new_customerId" TO "customerId";
ALTER TABLE "Order" RENAME COLUMN "new_productId" TO "productId";
ALTER TABLE "Order" RENAME COLUMN "new_paymentId" TO "paymentId";
ALTER TABLE "Order" RENAME COLUMN "new_saleId" TO "saleId";
ALTER TABLE "Order" ALTER COLUMN "customerId" SET NOT NULL, ALTER COLUMN "productId" SET NOT NULL;

ALTER TABLE "Payment" DROP COLUMN "id", DROP COLUMN "customerId";
ALTER TABLE "Payment" RENAME COLUMN "new_id" TO "id";
ALTER TABLE "Payment" RENAME COLUMN "new_customerId" TO "customerId";
ALTER TABLE "Payment" ALTER COLUMN "customerId" SET NOT NULL;

ALTER TABLE "Customer" DROP COLUMN "id";
ALTER TABLE "Customer" RENAME COLUMN "new_id" TO "id";

ALTER TABLE "Product" DROP COLUMN "id";
ALTER TABLE "Product" RENAME COLUMN "new_id" TO "id";

-- 4. chaves primárias + sequências (igual ao que o Prisma cria para autoincrement)
CREATE SEQUENCE "Customer_id_seq" AS INTEGER OWNED BY "Customer"."id";
CREATE SEQUENCE "Product_id_seq" AS INTEGER OWNED BY "Product"."id";
CREATE SEQUENCE "Order_id_seq" AS INTEGER OWNED BY "Order"."id";
CREATE SEQUENCE "Payment_id_seq" AS INTEGER OWNED BY "Payment"."id";

ALTER TABLE "Customer" ALTER COLUMN "id" SET NOT NULL, ALTER COLUMN "id" SET DEFAULT nextval('"Customer_id_seq"'),
  ADD CONSTRAINT "Customer_pkey" PRIMARY KEY ("id");
ALTER TABLE "Product" ALTER COLUMN "id" SET NOT NULL, ALTER COLUMN "id" SET DEFAULT nextval('"Product_id_seq"'),
  ADD CONSTRAINT "Product_pkey" PRIMARY KEY ("id");
ALTER TABLE "Order" ALTER COLUMN "id" SET NOT NULL, ALTER COLUMN "id" SET DEFAULT nextval('"Order_id_seq"'),
  ADD CONSTRAINT "Order_pkey" PRIMARY KEY ("id");
ALTER TABLE "Payment" ALTER COLUMN "id" SET NOT NULL, ALTER COLUMN "id" SET DEFAULT nextval('"Payment_id_seq"'),
  ADD CONSTRAINT "Payment_pkey" PRIMARY KEY ("id");

SELECT setval('"Customer_id_seq"', COALESCE((SELECT max("id") FROM "Customer"), 0) + 1, false);
SELECT setval('"Product_id_seq"', COALESCE((SELECT max("id") FROM "Product"), 0) + 1, false);
SELECT setval('"Order_id_seq"', COALESCE((SELECT max("id") FROM "Order"), 0) + 1, false);
SELECT setval('"Payment_id_seq"', COALESCE((SELECT max("id") FROM "Payment"), 0) + 1, false);

-- 5. chaves estrangeiras e índice (mesmos nomes e regras que o Prisma gera)
ALTER TABLE "Order"
  ADD CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "Order_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "Order_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Payment"
  ADD CONSTRAINT "Payment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "Order_customerId_paidAt_idx" ON "Order"("customerId", "paidAt");

COMMIT;
