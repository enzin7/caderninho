import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Inter, Inter_Tight } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";
import Toaster from "@/components/Toaster";
import { Analytics } from "@vercel/analytics/next";
import { getUserId } from "@/lib/auth";
import { db } from "@/lib/db";
import { THEME_COOKIE, isTheme, type Theme } from "@/lib/theme";

async function currentTheme(): Promise<Theme> {
  const v = (await cookies()).get(THEME_COOKIE)?.value;
  return isTheme(v) ? v : "system";
}

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-inter-tight",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Caderninho",
  description: "O caderninho do fiado: anote vendas e cobre pelo WhatsApp com PIX",
  appleWebApp: { capable: true, title: "Caderninho", statusBarStyle: "default" },
};

const LIGHT = "#f6f6f4";
const DARK = "#0f1011";

export async function generateViewport(): Promise<Viewport> {
  const theme = await currentTheme();
  return {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    themeColor:
      theme === "system"
        ? [
            { media: "(prefers-color-scheme: light)", color: LIGHT },
            { media: "(prefers-color-scheme: dark)", color: DARK },
          ]
        : theme === "dark"
          ? DARK
          : LIGHT,
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = await currentTheme();
  // a aba "Envios" só aparece para quem ligou "Faço envios"
  const uid = await getUserId();
  const shipping = uid
    ? ((await db.settings.findUnique({ where: { userId: uid }, select: { shippingEnabled: true } }))?.shippingEnabled ??
      false)
    : false;
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${interTight.variable} ${theme === "light" ? "" : theme}`}
      suppressHydrationWarning
    >
      {/* extensões do navegador (ex.: ColorZilla) injetam atributos no body */}
      <body className="min-h-dvh font-sans antialiased" suppressHydrationWarning>
        <main className="mx-auto max-w-lg px-5 pt-5 pb-36">{children}</main>
        <Nav shipping={shipping} />
        <Toaster />
        <Analytics />
      </body>
    </html>
  );
}
