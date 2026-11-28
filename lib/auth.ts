import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { COOKIE, verifySession } from "./session";

/** id da conta logada (null se não há sessão válida). */
export const getUserId = cache(async () => verifySession((await cookies()).get(COOKIE)?.value));

/** Para páginas: id da conta logada, ou manda para o login. Redireciona bloqueados. */
export async function requireUser() {
  const id = await getUserId();
  if (!id) redirect("/login");
  const user = await db.user.findUnique({ where: { id }, select: { blocked: true } });
  if (!user || user.blocked) {
    (await cookies()).delete(COOKIE);
    redirect("/login?suspensa=1");
  }
  return id;
}
