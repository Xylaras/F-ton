"use client";

import ClimaPanel from "@/components/clima/ClimaPanel";
import { useKp } from "@/hooks/useKp";

const kpFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** Lado direito do cabeçalho: clima em tempo real. O Kp só aparece quando liga o modo prontidão. */
export default function KpPanel() {
  const { data } = useKp();

  return (
    <section className="flex items-center gap-3" aria-label="Condições climáticas">
      <ClimaPanel />
      {data.readiness && data.kp !== null && (
        <p className="rounded-lg border border-amber-400/60 bg-amber-400/15 px-3 py-2 text-sm font-semibold text-amber-200" role="status">
          Tempestade solar (Kp {kpFormat.format(data.kp)}) — modo prontidão
          {data.source === "OVERRIDE" && <span className="ml-2 text-xs">SIMULADO</span>}
        </p>
      )}
    </section>
  );
}
