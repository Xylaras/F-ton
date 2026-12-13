"use client";

import { setTema, useTema } from "@/lib/theme";

/** Botão do cabeçalho: alterna entre tema escuro (padrão) e claro. */
export default function ThemeToggle() {
  const tema = useTema();
  const claro = tema === "claro";
  return (
    <button
      type="button"
      onClick={() => setTema(claro ? "escuro" : "claro")}
      aria-pressed={claro}
      title={claro ? "Mudar para o modo escuro" : "Mudar para o modo claro"}
      className="press flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-base font-semibold text-slate-200 hover:bg-slate-800"
    >
      <span aria-hidden="true">{claro ? "🌙" : "☀️"}</span>
      {claro ? "Modo escuro" : "Modo claro"}
    </button>
  );
}
