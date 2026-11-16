export const COOKIE = "bf_session";

export async function sessionToken() {
  const data = new TextEncoder().encode(`${process.env.APP_PASSWORD}:${process.env.AUTH_SECRET ?? "brownie"}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
