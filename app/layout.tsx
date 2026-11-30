import type { Metadata, Viewport } from "next";
import { Inter, Inter_Tight } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";
import Toaster from "@/components/Toaster";
import { Analytics } from "@vercel/analytics/next";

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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#f6f6f4",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${interTight.variable}`}>
      {/* extensões do navegador (ex.: ColorZilla) injetam atributos no body */}
      <body className="min-h-dvh font-sans antialiased" suppressHydrationWarning>
        <main className="mx-auto max-w-lg px-5 pt-5 pb-36">{children}</main>
        <Nav />
        <Toaster />
        <Analytics />
      </body>
    </html>
  );
}
