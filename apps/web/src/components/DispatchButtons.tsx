"use client";

import type { AlertRow, AlertStatus } from "@/core/types";
import { canAdvance } from "@/lib/dispatch";

interface Props {
  alert: AlertRow;
  busy: boolean;
  error: string | null;
  onChange: (status: AlertStatus) => void;
}

export default function DispatchButtons({ alert, busy, error, onChange }: Props) {
  const canDispatch = canAdvance(alert.status, "DESPACHADO");
  const canRescue = canAdvance(alert.status, "RESGATADO");

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        disabled={!canDispatch || busy}
        onClick={() => onChange("DESPACHADO")}
        className="press rounded-xl bg-blue-600 px-5 py-3.5 text-xl font-bold text-white shadow-[0_6px_20px_-8px_rgba(37,99,235,0.8)] hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none"
      >
        {alert.status === "PENDENTE" ? "Despachar equipe" : "Equipe despachada ✓"}
      </button>
      <button
        type="button"
        disabled={!canRescue || busy}
        onClick={() => onChange("RESGATADO")}
        className="press rounded-xl bg-emerald-600 px-5 py-3.5 text-xl font-bold text-white shadow-[0_6px_20px_-8px_rgba(16,185,129,0.8)] hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none"
      >
        {alert.status === "RESGATADO" ? "Resgatado ✓" : "Marcar resgatado"}
      </button>
      {busy && <p className="text-base text-slate-400">Gravando…</p>}
      {error && <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-base text-red-200">Não foi possível gravar: {error}. Tente de novo.</p>}
    </div>
  );
}
