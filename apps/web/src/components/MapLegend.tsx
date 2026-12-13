import type { EmergencyType } from "@/core/types";
import { TYPE_COLOR, TYPE_LABEL } from "@/lib/alertFormat";

const TYPES: EmergencyType[] = ["TRAUMA", "CLINICO", "PRESO"];

function Dot({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <span className={`inline-block h-4 w-4 shrink-0 rounded-full ${className ?? ""}`} style={style} />;
}

/** Legenda fixa sobre o mapa (canto inferior esquerdo). */
export default function MapLegend() {
  return (
    <div className="pointer-events-none absolute bottom-8 left-3 z-[1000] rounded-xl border border-slate-700 bg-slate-950/85 px-4 py-3 text-base text-slate-200 backdrop-blur">
      <ul className="flex flex-col gap-1.5">
        {TYPES.map((t) => (
          <li key={t} className="flex items-center gap-2">
            <Dot style={{ backgroundColor: TYPE_COLOR[t].hex }} />
            {TYPE_LABEL[t]}
          </li>
        ))}
        <li className="flex items-center gap-2">
          <Dot className="animate-pulse bg-slate-300" />
          Pendente pisca
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block w-6 shrink-0 border-t-4 border-dashed border-cyan-400" />
          Caminho na malha
        </li>
        <li className="flex items-center gap-2">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-xs font-extrabold text-slate-950">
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
