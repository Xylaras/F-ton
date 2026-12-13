"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Painel" },
  { href: "/simulacao", label: "Simulação" },
] as const;

export default function NavBar() {
  const pathname = usePathname();

  return (
    <header className="flex items-center gap-8 border-b border-slate-800 bg-slate-900 px-6 py-3">
      <span className="text-2xl font-bold tracking-tight">
        <span className="text-red-500">●</span> Apagão SOS
        <span className="ml-2 font-normal text-slate-400">Central</span>
      </span>
      <nav className="flex gap-2">
        {LINKS.map(({ href, label }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`rounded-lg px-4 py-2 text-lg font-semibold transition-colors ${
                active
                  ? "bg-cyan-500/15 text-cyan-300"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
      {/* C5: aqui entra o <KpPanel /> da trilha D, alinhado à direita. */}
      <div id="kp-slot" className="ml-auto" />
    </header>
  );
}
