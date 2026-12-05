/**
 * Remove categorias de cliente do sistema (ESTAGIARIO, JOVEM_APRENDIZ, CLT,
 * SUPERVISOR, EXTERNO) e as converte em CustomCategory para os usuários que
 * as usavam (IDs 2 e 5). Os clientes desses usuários são atualizados para
 * apontar para o novo "c:{id}". Clientes de outros usuários ficam com type="".
 */

import { PrismaClient } from "@prisma/client";
import { config } from "dotenv";
config();

const db = new PrismaClient();

const SYSTEM_TYPES = {
  ESTAGIARIO:    { name: "Estagiário",    color: "#4F81BD" },
  JOVEM_APRENDIZ:{ name: "Jovem Aprendiz",color: "#9B59B6" },
  CLT:           { name: "CLT",           color: "#70AD47" },
  SUPERVISOR:    { name: "Supervisor",    color: "#E74C3C" },
  EXTERNO:       { name: "Externo",       color: "#F4B942" },
};

const MIGRATE_USER_IDS = [2, 5];

async function main() {
  for (const userId of MIGRATE_USER_IDS) {
    console.log(`\n── Usuário ${userId} ──`);

    // quais system types esse usuário usa?
    const usedTypes = await db.customer.findMany({
      where: { userId, type: { in: Object.keys(SYSTEM_TYPES) } },
      select: { id: true, type: true },
    });
    const usedKeys = [...new Set(usedTypes.map((c) => c.type))];
    console.log("  Tipos em uso:", usedKeys);
    if (!usedKeys.length) { console.log("  Nada a migrar."); continue; }

    // cria ou reutiliza um CustomCategory para cada tipo
    const mapping = {}; // "CLT" → "c:7"
    for (const key of usedKeys) {
      const { name, color } = SYSTEM_TYPES[key];
      let cat = await db.customCategory.findFirst({
        where: { userId, kind: "CUSTOMER_TYPE", name: { equals: name, mode: "insensitive" } },
      });
      if (!cat) {
        cat = await db.customCategory.create({ data: { userId, kind: "CUSTOMER_TYPE", name, color } });
        console.log(`  Criou CustomCategory id=${cat.id} "${name}"`);
      } else {
        console.log(`  Reutilizou CustomCategory id=${cat.id} "${name}"`);
      }
      mapping[key] = `c:${cat.id}`;
    }

    // atualiza os clientes um tipo de cada vez
    for (const [key, newType] of Object.entries(mapping)) {
      const ids = usedTypes.filter((c) => c.type === key).map((c) => c.id);
      const { count } = await db.customer.updateMany({
        where: { id: { in: ids }, userId },
        data: { type: newType },
      });
      console.log(`  ${key} → ${newType}: ${count} cliente(s) atualizados`);
    }
  }

  // zera type dos clientes de outros usuários que ainda usem chaves do sistema
  const others = await db.customer.updateMany({
    where: { type: { in: Object.keys(SYSTEM_TYPES) } },
    data: { type: "" },
  });
  if (others.count) console.log(`\nOutros usuários: ${others.count} cliente(s) com type="" (eram chaves do sistema)`);

  console.log("\n✓ Migração concluída.");
}

main().catch(console.error).finally(() => db.$disconnect());
