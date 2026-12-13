"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";

/** `right`: conteúdo do lado direito do cabeçalho (o <KpPanel /> da trilha D, vindo do layout). */
export default function NavBar({ right }: { right?: ReactNode }) {
  const pathname = usePathname();

  // relative + z acima do mapa (Leaflet usa até 1000): o painel de clima abre por cima de tudo.
  return (
    <header className="relative z-[1100] flex items-center gap-8 border-b border-slate-800 bg-slate-950/80 px-6 py-2.5 backdrop-blur">
      <div className="flex items-baseline gap-3">
        <Link
          href="/"
          className="press flex items-center gap-2.5 rounded-lg"
          aria-current={pathname === "/" ? "page" : undefined}
        >
          {/* Marca: um ponto de SOS emitindo sinal para a malha. */}
          <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" className="shrink-0 self-center">
            <circle cx="16" cy="16" r="5" fill="#ff4a3d" />
            <path d="M9 9a10 10 0 0 0 0 14M23 9a10 10 0 0 1 0 14" fill="none" stroke="#ff4a3d" strokeOpacity="0.55" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M5 5a15.5 15.5 0 0 0 0 22M27 5a15.5 15.5 0 0 1 0 22" fill="none" stroke="#46d2f0" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="font-display text-3xl font-bold leading-none tracking-tight">
            PULSO
          </span>
        </Link>
        {/* Simulador fica discreto: link pequeno no canto, a tela principal é o painel. */}
        {pathname.startsWith("/simulacao") ? (
          <Link href="/" className="press rounded px-1 text-sm text-slate-500 underline-offset-4 hover:text-slate-200 hover:underline">
            ← painel
          </Link>
        ) : (
          <Link href="/simulacao" className="press rounded px-1 text-sm text-slate-500 underline-offset-4 hover:text-slate-200 hover:underline">
            simulação
          </Link>
        )}
      </div>
      <div className="ml-auto flex items-center gap-4 text-lg">
        {right}
        <ThemeToggle />
      </div>
    </header>
  );
}
