"use client";

import dynamic from "next/dynamic";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { AlertRow, AlertStatus } from "@/core/types";
import AlertDetail from "@/components/AlertDetail";
import AlertList from "@/components/AlertList";
import { useAlerts, type AlertsConnection } from "@/hooks/useAlerts";
import { buildDemoAlerts } from "@/lib/demoAlerts";
import { canAdvance, updateAlertStatus, withStatus } from "@/lib/dispatch";

// Leaflet lê window ao ser importado: só no navegador.
const AlertMap = dynamic(() => import("@/components/AlertMap"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-xl text-slate-500">Carregando mapa…</div>,
});

/** ?demo=1 na URL mostra alertas falsos locais (nada é gravado no banco). */
function useDemoFlag(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).has("demo"),
    () => false,
  );
}

const CONNECTION_LABEL: Record<AlertsConnection, { text: string; dot: string }> = {
  "sem-config": { text: "Supabase não configurado", dot: "bg-amber-500" },
  conectando: { text: "Conectando…", dot: "bg-slate-400 animate-pulse" },
  "ao-vivo": { text: "Ao vivo", dot: "bg-emerald-500" },
  erro: { text: "Sem conexão", dot: "bg-red-500" },
};

export default function Dashboard() {
  const live = useAlerts();
  const demo = useDemoFlag();
  const demoBase = useMemo(() => (demo ? buildDemoAlerts() : []), [demo]);
  // Status alterados nos alertas DEMO ficam só aqui (nunca vão para o banco).
  const [demoStatus, setDemoStatus] = useState<Record<string, AlertRow>>({});
  const demoAlerts = useMemo(() => demoBase.map((a) => demoStatus[a.id] ?? a), [demoBase, demoStatus]);
  const alerts = useMemo(() => (demo ? [...demoAlerts, ...live.alerts] : live.alerts), [demo, demoAlerts, live.alerts]);
  const { connection, error, applyLocal } = live;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dispatchError, setDispatchError] = useState<{ id: string; message: string } | null>(null);
  const selected = alerts.find((a) => a.id === selectedId) ?? null;
  const pending = alerts.filter((a) => a.status === "PENDENTE").length;
  const conn = CONNECTION_LABEL[connection];

  async function changeStatus(alert: AlertRow, status: AlertStatus) {
    if (!canAdvance(alert.status, status) || busyId) return;
    const at = new Date().toISOString();
    const next = withStatus(alert, status, at);
    setDispatchError(null);

    if (demoBase.some((d) => d.id === alert.id)) {
      setDemoStatus((cur) => ({ ...cur, [alert.id]: next }));
      return;
    }

    applyLocal(next); // otimista: o telão muda na hora
    setBusyId(alert.id);
    try {
      await updateAlertStatus(alert.id, status, at);
    } catch (e) {
      applyLocal(alert); // desfaz
      setDispatchError({ id: alert.id, message: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[clamp(20rem,24vw,28rem)_minmax(0,1fr)_clamp(18rem,22vw,26rem)]">
      <aside className="flex min-h-0 flex-col border-r border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <h2 className="text-xl font-bold">
            {demo && <span className="mr-2 rounded bg-amber-500 px-2 py-0.5 text-base text-slate-950">DEMO</span>}
            Emergências <span className="text-slate-400">({alerts.length})</span>
            {pending > 0 && <span className="ml-2 text-red-400">{pending} {pending === 1 ? "pendente" : "pendentes"}</span>}
          </h2>
          <span className="flex items-center gap-2 text-base text-slate-300" title={error ?? undefined}>
            <span className={`h-3 w-3 rounded-full ${conn.dot}`} />
            {conn.text}
          </span>
        </div>
        {connection === "sem-config" && !demo ? (
          <p className="p-6 text-lg text-amber-300">
            Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY em apps/web/.env.local.
          </p>
        ) : (
          <AlertList alerts={alerts} selectedId={selectedId} onSelect={setSelectedId} />
        )}
      </aside>

      <section className="relative min-h-0 bg-slate-900">
        <AlertMap alerts={alerts} selected={selected} onSelect={setSelectedId} />
      </section>

      <aside className="min-h-0 overflow-y-auto overflow-x-hidden border-l border-slate-800">
        {selected ? (
          <AlertDetail
            alert={selected}
            busy={busyId === selected.id}
            error={dispatchError?.id === selected.id ? dispatchError.message : null}
            onChangeStatus={(status) => void changeStatus(selected, status)}
          />
        ) : (
          <div className="flex h-full items-center justify-center p-6 text-center text-2xl text-slate-500">
            Selecione uma emergência na lista ou no mapa
          </div>
        )}
      </aside>
    </div>
  );
}
