import type { Metadata, Viewport } from "next";
import "./globals.css";
import Nav from "@/components/Nav";
import Toaster from "@/components/Toaster";

export const metadata: Metadata = {
  title: "Brownie Fiado",
  description: "Controle de vendas e cobrança",
  appleWebApp: { capable: true, title: "Brownies", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#3b2416",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      {/* extensões do navegador (ex.: ColorZilla) injetam atributos no body */}
      <body className="min-h-dvh antialiased" suppressHydrationWarning>
        <main className="mx-auto max-w-lg px-4 pt-5 pb-28">{children}</main>
        <Nav />
        <Toaster />
      </body>
    </html>
  );
}
