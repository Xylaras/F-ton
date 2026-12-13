"use client";

import type { AlertRow } from "@/core/types";
import { latencyMs } from "@/core/helpers";
import SeverityBadge from "@/components/SeverityBadge";
import ViaBadge from "@/components/ViaBadge";
import {
  STATUS_BADGE,
  STATUS_LABEL,
  TYPE_COLOR,
  TYPE_LABEL,
  formatDuration,
  formatTime,
  prioritizeAlerts,
} from "@/lib/alertFormat";

interface Props {
  alerts: AlertRow[];
  selectedId: string | null;
  /** Último alerta chegado pelo Realtime: o cartão pisca em destaque por alguns segundos. */
  flashId?: string | null;
  onSelect: (id: string) => void;
  /** Textos quando a lista está vazia (padrão: emergências ativas). */
  emptyTitle?: string;
  emptyHint?: string;
}

export default function AlertList({
  alerts,
  selectedId,
  flashId,
  onSelect,
  emptyTitle = "Nenhuma emergência ativa",
  emptyHint = "Novos alertas aparecem aqui sem recarregar.",
}: Props) {
  if (alerts.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-center">
        <div>
          <p className="text-2xl font-semibold text-slate-300">{emptyTitle}</p>
          <p className="mt-2 text-lg text-slate-400">{emptyHint}</p>
        </div>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-2 overflow-y-auto p-3">
      {prioritizeAlerts(alerts).map((a) => {
        const color = TYPE_COLOR[a.type];
        const selected = a.id === selectedId;
        return (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => onSelect(a.id)}
              aria-pressed={selected}
              className={`press group relative w-full overflow-hidden rounded-xl border bg-slate-900 py-3 pl-5 pr-4 text-left hover:bg-slate-800/80 ${
                selected ? "border-cyan-400/70 bg-slate-800/80 shadow-[0_0_0_1px_rgba(70,210,240,0.35)]" : "border-slate-800"
              } ${a.status === "PENDENTE" ? "card-sinal" : ""} ${a.status === "RESGATADO" ? "opacity-70" : ""} ${
                a.id === flashId ? "card-new" : ""
              }`}
            >
              {/* Faixa lateral na cor do tipo de emergência. */}
              <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${color.bg}`} />
              <div className="flex items-center justify-between gap-3">
                <span className={`font-display text-3xl font-bold leading-none ${color.text}`}>{TYPE_LABEL[a.type]}</span>
                <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-semibold ${STATUS_BADGE[a.status]}`}>
                  {a.status === "PENDENTE" && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400" />}
                  {STATUS_LABEL[a.status]}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-base text-slate-300">
                <SeverityBadge alert={a} />
                <ViaBadge alert={a} />
                <span>chegou em {formatDuration(latencyMs(a))}</span>
              </div>
              <div className="mt-1 text-sm text-slate-500">
                Recebido às {formatTime(a.received_at)}
                {a.lat === null || a.lon === null ? ", sem localização" : ""}
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
