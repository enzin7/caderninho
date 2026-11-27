import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// formato: "scrypt$<sal hex>$<hash hex>" (o script de migração gera igual)
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((res, rej) =>
    scrypt(password.normalize("NFKC"), salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k))),
  );

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${(await derive(password, salt)).toString("hex")}`;
}

/** Hash de mentira para gastar o mesmo tempo quando o e-mail não existe (não revela quais e-mails têm conta). */
const DUMMY = `scrypt$${"0".repeat(32)}$${"0".repeat(128)}`;

export async function checkPassword(password: string, stored: string | null | undefined) {
  const [algo, salt, hash] = (stored ?? DUMMY).split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const got = await derive(password, Buffer.from(salt, "hex"));
  const want = Buffer.from(hash, "hex");
  return stored != null && got.length === want.length && timingSafeEqual(got, want);
}
