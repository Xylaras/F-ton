import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import KpPanel from "@/components/kp/KpPanel";
import NavBar from "@/components/NavBar";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Apagão SOS — Central",
  description: "Painel de emergências recebidas pela malha de celulares",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex h-screen flex-col bg-slate-950 text-slate-100">
        <NavBar
          right={
            <Suspense fallback={<span className="text-slate-400">Kp…</span>}>
              <KpPanel />
            </Suspense>
          }
        />
        <main className="flex min-h-0 flex-1 flex-col overflow-auto">{children}</main>
      </body>
    </html>
  );
}
