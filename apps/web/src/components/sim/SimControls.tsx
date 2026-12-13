import type { SimParams } from "@/core";

type Props = {
  params: SimParams;
  playing: boolean;
  canPlay: boolean;
  onChange: (next: SimParams) => void;
  onRun: () => void;
  onTogglePlay: () => void;
  onPitch: () => void;
};

// Limites mantêm o sweep (4 níveis × 10 rodadas, vizinhança O(n²)) rápido o bastante no navegador.
const fields: Array<{ key: keyof Pick<SimParams, "population" | "adoption" | "radiusMeters" | "gateways" | "seed">; label: string; min: number; max: number; step: number; format?: (value: number) => string }> = [
  { key: "population", label: "População", min: 20, max: 1000, step: 20 },
  { key: "adoption", label: "Adoção", min: 0.01, max: 0.25, step: 0.01, format: (value) => `${Math.round(value * 100)}%` },
  { key: "radiusMeters", label: "Alcance Bluetooth", min: 5, max: 100, step: 5, format: (value) => `${value} m` },
  { key: "gateways", label: "Gateways", min: 1, max: 12, step: 1 },
  { key: "seed", label: "Semente", min: 1, max: 9999, step: 1 },
];

export default function SimControls({ params, playing, canPlay, onChange, onRun, onTogglePlay, onPitch }: Props) {
  return (
    <aside className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <div>
        <h2 className="text-xl font-bold text-white">Parâmetros</h2>
        <p className="mt-1 text-sm text-slate-400">Ajuste a cidade e repita exatamente o cenário pela semente.</p>
      </div>
      {fields.map(({ key, label, min, max, step, format }) => {
        const value = params[key];
        return (
          <label key={key} className="block">
            <span className="mb-2 flex justify-between gap-3 text-sm font-semibold text-slate-300">
              {label}<output className="tabular-nums text-cyan-300">{format ? format(value) : value}</output>
            </span>
            <input
              className="w-full accent-cyan-400"
              type="range"
              min={min}
              max={max}
              step={step}
              value={value}
              disabled={playing}
              onChange={(event) => onChange({ ...params, [key]: Number(event.target.value) })}
            />
          </label>
        );
      })}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onRun} className="press rounded-lg bg-cyan-500 px-4 py-2.5 font-bold text-slate-950 hover:bg-cyan-400">
          Executar
        </button>
        <button type="button" onClick={onTogglePlay} disabled={!canPlay} className="press rounded-lg border border-slate-700 px-4 py-2.5 font-bold text-slate-100 hover:bg-slate-800 disabled:opacity-40">
          {playing ? "Pausar" : "Reproduzir"}
        </button>
      </div>
      <button type="button" onClick={onPitch} className="press w-full rounded-lg border border-amber-400/50 bg-amber-400/10 px-4 py-2 text-sm font-bold text-amber-200 hover:bg-amber-400/20">
        Cenário do pitch
      </button>
    </aside>
  );
}
