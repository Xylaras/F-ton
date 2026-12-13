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
        className="rounded-xl bg-blue-600 px-5 py-4 text-2xl font-bold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
      >
        {alert.status === "PENDENTE" ? "Despachar equipe" : "Equipe despachada ✓"}
      </button>
      <button
        type="button"
        disabled={!canRescue || busy}
        onClick={() => onChange("RESGATADO")}
        className="rounded-xl bg-emerald-600 px-5 py-4 text-2xl font-bold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
      >
        {alert.status === "RESGATADO" ? "Resgatado ✓" : "Marcar resgatado"}
      </button>
      {busy && <p className="text-lg text-slate-400">Gravando…</p>}
      {error && <p className="rounded-lg bg-red-950 px-3 py-2 text-lg text-red-300">Não foi possível gravar: {error}</p>}
    </div>
  );
}
