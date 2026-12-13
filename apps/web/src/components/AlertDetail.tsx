"use client";

import type { AlertRow, AlertStatus } from "@/core/types";
import { latencyMs } from "@/core/helpers";
import ViaBadge from "@/components/ViaBadge";
import DispatchButtons from "@/components/DispatchButtons";
import HopTimeline from "@/components/HopTimeline";
import {
  LOC_SRC_LABEL,
  STATUS_BADGE,
  STATUS_LABEL,
  TYPE_COLOR,
  TYPE_LABEL,
  formatCoord,
  formatDuration,
  formatTime,
} from "@/lib/alertFormat";

interface Props {
  alert: AlertRow;
  busy: boolean;
  error: string | null;
  onChangeStatus: (status: AlertStatus) => void;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-base uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="text-xl text-slate-100">{children}</dd>
    </div>
  );
}

export default function AlertDetail({ alert, busy, error, onChangeStatus }: Props) {
  const color = TYPE_COLOR[alert.type];
  const gateway = alert.hops.at(-1);
  const hasPos = alert.lat !== null && alert.lon !== null;

  return (
    <div className="flex flex-col gap-5 p-5">
      <div className={`rounded-xl border-l-8 ${color.border} bg-slate-900 p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={`text-4xl font-extrabold ${color.text}`}>{TYPE_LABEL[alert.type]}</h2>
          <span className={`rounded-md px-3 py-1 text-lg font-bold uppercase ${STATUS_BADGE[alert.status]}`}>
            {STATUS_LABEL[alert.status]}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xl">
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
                <span className="font-mono">
                  {formatCoord(alert.lat as number)}, {formatCoord(alert.lon as number)}
                </span>
                {alert.acc_m !== null && <span className="ml-2 text-slate-300">± {alert.acc_m} m</span>}
                <span className="block text-lg text-slate-400">{LOC_SRC_LABEL[alert.loc_src]}</span>
              </>
            ) : (
              <span className="text-amber-300">Sem localização</span>
            )}
          </Field>
        </div>
        <div className="col-span-2">
          <Field label="Entregue por">
            {gateway?.name ?? alert.gateway_node}{" "}
            <span className="font-mono text-lg text-slate-500">({alert.gateway_node})</span>
          </Field>
        </div>
        {alert.status_updated_at && (
          <div className="col-span-2">
            <Field label="Status atualizado às">{formatTime(alert.status_updated_at)}</Field>
          </div>
        )}
      </dl>

      <section>
        <h3 className="mb-3 text-lg font-bold uppercase tracking-wide text-slate-400">Caminho na malha</h3>
        <HopTimeline alert={alert} />
      </section>
    </div>
  );
}
