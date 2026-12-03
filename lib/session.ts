// Sessão sem estado: cookie "userId.expira.assinatura" (HMAC-SHA256 com AUTH_SECRET).
// Só Web Crypto, para rodar igual no proxy e no servidor.
import { toId } from "./format";

export const COOKIE = "cd_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 365; // 1 ano (app instalado no celular)

const enc = new TextEncoder();

async function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET não configurado");
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

function fromB64url(s: string) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export async function signSession(userId: number) {
  const body = `${userId}.${Math.floor(Date.now() / 1000) + SESSION_MAX_AGE}`;
  return `${body}.${b64url(await crypto.subtle.sign("HMAC", await key(), enc.encode(body)))}`;
}

/** id da conta e quando a sessão foi emitida (ms), se o cookie é válido; senão null */
export async function readSession(token: string | undefined): Promise<{ id: number; issuedAt: number } | null> {
  const id = await verifySession(token);
  const exp = Number(token?.split(".")[1]);
  return id && exp ? { id, issuedAt: (exp - SESSION_MAX_AGE) * 1000 } : null;
}

/** id da conta se o cookie é válido e não expirou; senão null */
export async function verifySession(token: string | undefined): Promise<number | null> {
  const m = token?.match(/^(\d+)\.(\d+)\.([\w-]+)$/);
  if (!m) return null;
  const [, id, exp, sig] = m;
  if (Number(exp) * 1000 < Date.now()) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await key(), fromB64url(sig), enc.encode(`${id}.${exp}`));
    return ok ? toId(id) : null;
  } catch {
    return null;
  }
}
