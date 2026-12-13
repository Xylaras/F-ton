import type { EmergencyType } from "@/core/types";
import { TYPE_COLOR, TYPE_LABEL } from "@/lib/alertFormat";

const TYPES: EmergencyType[] = ["TRAUMA", "CLINICO", "PRESO"];

function Dot({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <span className={`inline-block h-3 w-3 shrink-0 rounded-full ${className ?? ""}`} style={style} />;
}

/** Legenda fixa sobre o mapa (canto inferior esquerdo). */
export default function MapLegend() {
  return (
    <div className="pointer-events-none absolute bottom-8 left-3 z-[1000] rounded-xl border border-slate-700/70 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-300 shadow-lg backdrop-blur">
      <ul className="flex flex-col gap-1">
        {TYPES.map((t) => (
          <li key={t} className="flex items-center gap-2">
            <Dot style={{ backgroundColor: TYPE_COLOR[t].hex }} />
            {TYPE_LABEL[t]}
          </li>
        ))}
        <li className="flex items-center gap-2">
          <Dot className="animate-pulse bg-slate-300" />
          Aguardando equipe (pisca)
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block w-5 shrink-0 border-t-[3px] border-dashed border-cyan-400" />
          Caminho na malha
        </li>
        <li className="flex items-center gap-2">
          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-[10px] font-bold text-slate-950">
            1
          </span>
          Celular que repassou
        </li>
        <li className="flex items-center gap-2">
          <Dot className="border-2 border-dashed border-slate-300 bg-transparent" />
          Precisão do GPS
        </li>
      </ul>
    </div>
  );
}
