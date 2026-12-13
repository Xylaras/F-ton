"use client";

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
  const { data, loading, error } = useKp();
  const simulated = data.source === "OVERRIDE";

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
        {error && (
          <p className="text-xs text-rose-300" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
