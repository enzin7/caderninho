import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, verifySession } from "./lib/session";

const PUBLIC = ["/login", "/cadastro"];

export async function proxy(req: NextRequest) {
  const logged = (await verifySession(req.cookies.get(COOKIE)?.value)) !== null;
  const isPublic = PUBLIC.includes(req.nextUrl.pathname);
  if (logged && isPublic) return NextResponse.redirect(new URL("/", req.url));
  if (logged || isPublic) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  matcher: ["/((?!_next|_vercel|manifest.webmanifest|icon|apple-icon|favicon.ico).*)"],
};
