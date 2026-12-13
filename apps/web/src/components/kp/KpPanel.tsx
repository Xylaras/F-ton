"use client";

import { useState } from "react";
import { useKp } from "@/hooks/useKp";

export default function KpPanel() {
  const { data, loading, error, setOverride, canOverride } = useKp();
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const simulated = data.source === "OVERRIDE";

  async function toggleStorm() {
    setSaving(true);
    setActionError(null);
    try {
      await setOverride(simulated ? null : 8);
    } catch {
      setActionError("Falha ao alterar a simulação");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="flex items-center gap-3" aria-label="Condições geomagnéticas">
      <div className="text-right leading-tight">
        <div className="flex items-baseline justify-end gap-2">
          <span className="text-sm font-semibold uppercase tracking-wider text-slate-400">Kp</span>
          <strong className={`text-2xl ${data.readiness ? "text-amber-300" : "text-emerald-300"}`}>
            {loading ? "…" : data.kp?.toFixed(1) ?? "—"}
          </strong>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-sm font-bold text-slate-200">G{data.gScale}</span>
        </div>
        <p className={`text-xs ${data.readiness ? "text-amber-300" : "text-slate-400"}`}>
          {simulated ? "valor simulado" : data.readiness ? "modo prontidão" : "monitoramento normal"}
        </p>
      </div>
      <button
        type="button"
        onClick={toggleStorm}
        disabled={saving || !canOverride}
        className={`rounded-lg border px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
          simulated
            ? "border-amber-400/60 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25"
            : "border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400/60 hover:text-amber-200"
        }`}
      >
        {saving ? "Salvando…" : simulated ? "Encerrar simulação" : "Simular tempestade"}
      </button>
      {(error || actionError) && <span className="sr-only" role="alert">{actionError ?? error}</span>}
    </section>
  );
}
