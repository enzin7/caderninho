import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, sessionToken } from "./lib/auth";

export async function proxy(req: NextRequest) {
  if (!process.env.APP_PASSWORD) return NextResponse.next(); // sem senha configurada = aberto
  const ok = req.cookies.get(COOKIE)?.value === (await sessionToken());
  if (ok) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  matcher: ["/((?!login|_next|manifest.webmanifest|icon|apple-icon|favicon.ico).*)"],
};
