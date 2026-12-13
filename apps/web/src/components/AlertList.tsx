"use client";

import type { AlertRow } from "@/core/types";
import {
  STATUS_BADGE,
  STATUS_LABEL,
  TYPE_COLOR,
  TYPE_LABEL,
  alertLatencyMs,
  formatDuration,
  formatTime,
} from "@/lib/alertFormat";

interface Props {
  alerts: AlertRow[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function ViaBadge({ alert }: { alert: AlertRow }) {
  return alert.via === "MESH" ? (
    <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 font-mono text-base font-semibold text-cyan-300">
      MESH · {alert.hop_count} {alert.hop_count === 1 ? "salto" : "saltos"}
    </span>
  ) : (
    <span className="rounded-md bg-slate-700/60 px-2 py-0.5 font-mono text-base font-semibold text-slate-300">
      DIRETO
    </span>
  );
}

export default function AlertList({ alerts, selectedId, onSelect }: Props) {
  if (alerts.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-center">
        <div>
          <p className="text-2xl font-semibold text-slate-300">Nenhuma emergência ativa</p>
          <p className="mt-2 text-lg text-slate-500">Novos alertas aparecem aqui sem recarregar.</p>
        </div>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-2 overflow-y-auto p-3">
      {alerts.map((a) => {
        const color = TYPE_COLOR[a.type];
        const selected = a.id === selectedId;
        return (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => onSelect(a.id)}
              aria-pressed={selected}
              className={`w-full rounded-xl border-l-8 ${color.border} bg-slate-900 p-4 text-left transition-colors hover:bg-slate-800 ${
                selected ? "ring-2 ring-cyan-400" : ""
              } ${a.status === "RESGATADO" ? "opacity-60" : ""}`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className={`text-2xl font-bold ${color.text}`}>{TYPE_LABEL[a.type]}</span>
                <span className={`rounded-md px-2 py-0.5 text-base font-bold uppercase ${STATUS_BADGE[a.status]}`}>
                  {STATUS_LABEL[a.status]}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-lg text-slate-300">
                <ViaBadge alert={a} />
                <span>chegou em {formatDuration(alertLatencyMs(a))}</span>
              </div>
              <div className="mt-1 text-base text-slate-500">
                recebido às {formatTime(a.received_at)}
                {a.lat === null || a.lon === null ? " · sem localização" : ""}
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
