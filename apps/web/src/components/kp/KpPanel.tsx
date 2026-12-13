"use client";

import { useState } from "react";
import type { GScale } from "@/core";
import ClimaPanel from "@/components/clima/ClimaPanel";
import { useKp } from "@/hooks/useKp";

const G_LABEL: Record<GScale, string> = {
  0: "calmo",
  1: "menor",
  2: "moderada",
  3: "forte",
  4: "severa",
  5: "extrema",
};

const kpFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export default function KpPanel() {
  const { data, loading, error, setOverride, canOverride } = useKp();
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const simulated = data.source === "OVERRIDE";
  const message = actionError ?? error;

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
      <ClimaPanel />
      <div className="text-right leading-tight">
        <p className={`text-lg font-bold ${data.readiness ? "text-amber-300" : "text-emerald-300"}`}>
          {loading
            ? "Kp …"
            : `Kp ${data.kp === null ? "—" : kpFormat.format(data.kp)} · G${data.gScale} — ${G_LABEL[data.gScale]}`}
          {simulated && <span className="ml-2 rounded bg-amber-400/20 px-1.5 py-0.5 text-xs text-amber-200">SIMULADO</span>}
        </p>
        {data.readiness ? (
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">Tempestade geomagnética — modo prontidão</p>
        ) : (
          <p className="text-xs text-slate-400">{data.source === "FALLBACK" ? "sem dados recentes da NOAA" : "monitoramento normal"}</p>
        )}
        {message && (
          <p className="text-xs text-rose-300" role="alert">
            {message}
          </p>
        )}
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
        {saving ? "Salvando…" : simulated ? "Voltar ao real" : "Simular tempestade (Kp 8)"}
      </button>
    </section>
  );
}
