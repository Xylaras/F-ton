"use client";

import { useEffect, useRef, useState } from "react";
import type { AlertRow, AlertStatus } from "@/core/types";
import { latencyMs } from "@/core/helpers";
import SeverityBadge from "@/components/SeverityBadge";
import ViaBadge from "@/components/ViaBadge";
import DispatchButtons from "@/components/DispatchButtons";
import HopTimeline from "@/components/HopTimeline";
import {
  LOC_SRC_LABEL,
  STATUS_BADGE,
  STATUS_LABEL,
  TYPE_COLOR,
  TYPE_LABEL,
  formatDuration,
  formatLatLon,
  formatTime,
  googleMapsUrl,
} from "@/lib/alertFormat";

/** Coordenadas selecionáveis + "Copiar" + "Abrir no Google Maps". */
function Coordinates({ lat, lon }: { lat: number; lon: number }) {
  const text = formatLatLon(lat, lon);
  const [copy, setCopy] = useState<"idle" | "ok" | "erro">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopy("ok");
    } catch {
      setCopy("erro");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopy("idle"), 2000);
  }

  return (
    <>
      <span className="select-all tabular-nums">{text}</span>
      <span className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className={`press rounded-lg px-3 py-1.5 text-base font-semibold ${
            copy === "ok"
              ? "bg-emerald-600 text-white"
              : copy === "erro"
                ? "bg-red-700 text-white"
                : "bg-slate-800 text-slate-100 hover:bg-slate-700"
          }`}
        >
          {copy === "ok" ? "Copiado!" : copy === "erro" ? "Não foi possível copiar" : "Copiar"}
        </button>
        <a
          href={googleMapsUrl(lat, lon)}
          target="_blank"
          rel="noopener noreferrer"
          className="press rounded-lg bg-slate-800 px-3 py-1.5 text-base font-semibold text-cyan-300 hover:bg-slate-700"
        >
          Abrir no Google Maps ↗
        </a>
      </span>
    </>
  );
}

interface Props {
  alert: AlertRow;
  busy: boolean;
  error: string | null;
  onChangeStatus: (status: AlertStatus) => void;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="text-lg text-slate-100">{children}</dd>
    </div>
  );
}

export default function AlertDetail({ alert, busy, error, onChangeStatus }: Props) {
  const color = TYPE_COLOR[alert.type];
  const gateway = alert.hops.at(-1);
  const hasPos = alert.lat !== null && alert.lon !== null;

  return (
    <div className="flex flex-col gap-5 p-5">
      <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-900 py-4 pl-6 pr-4">
        <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${color.bg}`} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={`font-display text-4xl font-bold leading-none ${color.text}`}>{TYPE_LABEL[alert.type]}</h2>
          <span className={`rounded-full px-3 py-1 text-base font-semibold ${STATUS_BADGE[alert.status]}`}>
            {STATUS_LABEL[alert.status]}
          </span>
        </div>
        <div className="mt-3">
          <SeverityBadge alert={alert} size="md" />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-lg">
          <ViaBadge alert={alert} />
          <span className="text-slate-200">chegou em {formatDuration(latencyMs(alert))}</span>
        </div>
      </div>

      <DispatchButtons alert={alert} busy={busy} error={error} onChange={onChangeStatus} />

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <Field label="Pedido às">{formatTime(alert.t0)}</Field>
        <Field label="Recebido às">{formatTime(alert.received_at)}</Field>
        <div className="col-span-2">
          <Field label="Localização">
            {hasPos ? (
              <>
                <Coordinates lat={alert.lat as number} lon={alert.lon as number} />
                <span className="mt-1 block text-base text-slate-400">
                  {alert.acc_m !== null && <span className="text-slate-300">± {alert.acc_m} m · </span>}
                  {LOC_SRC_LABEL[alert.loc_src]}
                </span>
              </>
            ) : (
              <span className="text-amber-300">Sem localização</span>
            )}
          </Field>
        </div>
        <div className="col-span-2">
          <Field label="Entregue por">
            {gateway?.name ?? alert.gateway_node}{" "}
            <span className="text-base text-slate-500">({alert.gateway_node})</span>
          </Field>
        </div>
        {alert.status_updated_at && (
          <div className="col-span-2">
            <Field label="Status atualizado às">{formatTime(alert.status_updated_at)}</Field>
          </div>
        )}
      </dl>

      <section>
        <h3 className="mb-3 text-base font-semibold text-slate-400">Caminho na malha</h3>
        <HopTimeline alert={alert} />
      </section>
    </div>
  );
}
