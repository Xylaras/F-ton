import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { Suspense } from "react";
import KpPanel from "@/components/kp/KpPanel";
import NavBar from "@/components/NavBar";
import "./globals.css";

// Barlow: tipografia de sinalização, legível de longe no telão. A condensada vai nos títulos.
const barlow = Barlow({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  title: "Apagão SOS — Central",
  description: "Painel de emergências recebidas pela malha de celulares",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${barlow.variable} ${barlowCondensed.variable} h-full antialiased`}
    >
      <body className="flex h-screen flex-col bg-slate-950 text-slate-100">
        <NavBar
          right={
            <Suspense fallback={<span className="text-sm text-slate-400">Clima…</span>}>
              <KpPanel />
            </Suspense>
          }
        />
        <main className="flex min-h-0 flex-1 flex-col overflow-auto">{children}</main>
      </body>
    </html>
  );
}
