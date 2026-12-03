import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { COOKIE, readSession, verifySession } from "./session";

/** id da conta logada (null se não há sessão válida). */
export const getUserId = cache(async () => verifySession((await cookies()).get(COOKIE)?.value));

/** Para páginas: id da conta logada, ou manda para o login. Redireciona bloqueados. */
export async function requireUser() {
  const session = await readSession((await cookies()).get(COOKIE)?.value);
  if (!session) redirect("/login");
  const { id, issuedAt } = session;
  const user = await db.user.findUnique({ where: { id }, select: { blocked: true, passwordChangedAt: true } });
  if (!user || user.blocked) {
    (await cookies()).delete(COOKIE);
    redirect("/login?suspensa=1");
  }
  // senha trocada em outro aparelho depois que esta sessão começou: entra de novo
  if (user.passwordChangedAt && issuedAt < user.passwordChangedAt.getTime() - 1000) {
    (await cookies()).delete(COOKIE);
    redirect("/login");
  }
  return id;
}
