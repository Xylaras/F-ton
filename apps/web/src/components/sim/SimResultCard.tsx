import type { SimResult } from "@/core";

function duration(seconds: number | null) {
  if (seconds === null) return "Não entregue";
  const minutes = Math.floor(seconds / 60);
  return `${minutes} min ${seconds % 60} s`;
}

export default function SimResultCard({ result, frameTime }: { result: SimResult; frameTime: number }) {
  const delivered = result.deliveredAtSec !== null;
  return (
    <section className={`rounded-2xl border p-5 ${delivered ? "border-emerald-500/40 bg-emerald-500/10" : "border-rose-500/40 bg-rose-500/10"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-slate-400">Tempo da animação</p>
          <p className="text-2xl font-bold text-white">{duration(frameTime)}</p>
        </div>
        <div className="text-right">
          <p className={`text-xl font-bold ${delivered ? "text-emerald-300" : "text-rose-300"}`}>{delivered ? `Entregue em ${duration(result.deliveredAtSec)}` : "Não entregue no tempo simulado"}</p>
          <p className="text-sm text-slate-300">{delivered ? `${result.hopCount} saltos até a internet` : "Nenhum gateway alcançado"}</p>
        </div>
      </div>
    </section>
  );
}
