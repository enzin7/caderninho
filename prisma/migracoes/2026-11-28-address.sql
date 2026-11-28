-- Adiciona campo de endereço opcional aos clientes.
ALTER TABLE "Customer" ADD COLUMN "address" TEXT NOT NULL DEFAULT '';
