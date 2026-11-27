import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { prisma?: PrismaClient };
export const db = g.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.prisma = db;

/** Configuração da conta (cria com os padrões se ainda não existe). */
export async function getSettings(userId: number) {
  return db.settings.upsert({ where: { userId }, update: {}, create: { userId } });
}
