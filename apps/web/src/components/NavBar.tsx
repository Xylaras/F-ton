"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** `right`: conteúdo do lado direito do cabeçalho (o <KpPanel /> da trilha D, vindo do layout). */
export default function NavBar({ right }: { right?: ReactNode }) {
  const pathname = usePathname();

  return (
    <header className="flex items-center gap-8 border-b border-slate-800 bg-slate-900 px-6 py-3">
      <div className="flex items-baseline gap-3">
        <Link href="/" className="text-2xl font-bold tracking-tight" aria-current={pathname === "/" ? "page" : undefined}>
          <span className="text-red-500">●</span> Apagão SOS
          <span className="ml-2 font-normal text-slate-400">Central</span>
        </Link>
        {/* Simulador fica discreto: link pequeno no canto, a tela principal é o painel. */}
        {pathname.startsWith("/simulacao") ? (
          <Link href="/" className="text-xs text-slate-500 underline-offset-2 hover:text-slate-300 hover:underline">
            ← painel
          </Link>
        ) : (
          <Link href="/simulacao" className="text-xs text-slate-500 underline-offset-2 hover:text-slate-300 hover:underline">
            simulação
          </Link>
        )}
      </div>
      <div className="ml-auto flex items-center text-lg">{right}</div>
    </header>
  );
}
