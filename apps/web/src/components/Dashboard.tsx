"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { AlertRow, AlertStatus } from "@/core/types";
import AlertDetail from "@/components/AlertDetail";
import AlertList from "@/components/AlertList";
import MapLegend from "@/components/MapLegend";
import { useBeep } from "@/hooks/useBeep";
import { useAlerts, type AlertsConnection } from "@/hooks/useAlerts";
import { buildDemoAlerts } from "@/lib/demoAlerts";
import { canAdvance, updateAlertStatus, withStatus } from "@/lib/dispatch";

// Leaflet lê window ao ser importado: só no navegador.
const AlertMap = dynamic(() => import("@/components/AlertMap"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-xl text-slate-400">Carregando mapa…</div>,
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
  const { connection, error, applyLocal, lastInsert, lastInsertId } = live;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const sound = useBeep();

  // Alerta novo pelo Realtime: seleciona sozinho (o mapa enquadra) e destaca o cartão.
  const [seenInsertId, setSeenInsertId] = useState(lastInsertId);
  if (lastInsertId !== seenInsertId) {
    setSeenInsertId(lastInsertId);
    if (lastInsertId) setSelectedId(lastInsertId);
  }

  // Bipe a cada alerta novo (só toca depois de "Ativar som"); nível 3 (risco de morte) toca 3 vezes.
  const { beep } = sound;
  useEffect(() => {
    if (lastInsert) beep(lastInsert.severity === 3 ? 3 : 1);
  }, [lastInsert, beep]);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [dispatchError, setDispatchError] = useState<{ id: string; message: string } | null>(null);
  const selected = alerts.find((a) => a.id === selectedId) ?? null;
  const pending = alerts.filter((a) => a.status === "PENDENTE").length;
  // Resgatados saem da lista de emergências e vão para "Registros".
  const ativas = useMemo(() => alerts.filter((a) => a.status !== "RESGATADO"), [alerts]);
  const registros = useMemo(() => alerts.filter((a) => a.status === "RESGATADO"), [alerts]);
  const [aba, setAba] = useState<"ativas" | "registros">("ativas");
  // O mapa mostra só as ativas (e o registro aberto, se houver).
  const noMapa = useMemo(
    () => (selected && selected.status === "RESGATADO" ? [...ativas, selected] : ativas),
    [ativas, selected],
  );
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
        <div className="flex flex-col gap-2 border-b border-slate-800 px-4 pb-3 pt-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold">
              {demo && <span className="mr-2 rounded-md bg-amber-400 px-2 py-0.5 align-middle text-sm text-slate-950">Demo</span>}
              {pending > 0 ? (
                <span className="text-red-300">
                  {pending} aguardando equipe
                </span>
              ) : (
                <span className="text-slate-300">Sem pendências</span>
              )}
            </h2>
            <span className="flex items-center gap-2 text-sm text-slate-400" title={error ?? undefined}>
              <span className={`h-2.5 w-2.5 rounded-full ${conn.dot}`} />
              {conn.text}
            </span>
          </div>
          <div className="flex gap-1 rounded-xl bg-slate-900 p-1" role="tablist" aria-label="Lista de alertas">
              <button
                type="button"
                role="tab"
                aria-selected={aba === "ativas"}
                onClick={() => setAba("ativas")}
                className={`press flex-1 rounded-lg px-3 py-1.5 text-lg font-semibold ${
                  aba === "ativas" ? "bg-slate-700/80 text-white shadow-sm" : "text-slate-400 hover:text-slate-100"
                }`}
              >
                Emergências <span className={aba === "ativas" ? "text-slate-300" : "text-slate-500"}>{ativas.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={aba === "registros"}
                onClick={() => setAba("registros")}
                className={`press flex-1 rounded-lg px-3 py-1.5 text-lg font-semibold ${
                  aba === "registros" ? "bg-slate-700/80 text-white shadow-sm" : "text-slate-400 hover:text-slate-100"
                }`}
              >
                Registros <span className={aba === "registros" ? "text-slate-300" : "text-slate-500"}>{registros.length}</span>
              </button>
          </div>
        </div>
        {connection === "sem-config" && !demo ? (
          <p className="p-6 text-lg text-amber-300">
            Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY em apps/web/.env.local.
          </p>
        ) : (
          <>
            {connection === "erro" && (
              <p className="m-3 rounded-lg bg-red-950 px-4 py-3 text-lg text-red-200">
                Sem conexão com o banco{error ? `: ${error}` : ""}. Tentando de novo… (recarregue a página se não voltar)
              </p>
            )}
            {connection === "conectando" && alerts.length === 0 ? (
              <p className="p-6 text-center text-xl text-slate-400">Carregando emergências…</p>
            ) : (
              <AlertList
                alerts={aba === "ativas" ? ativas : registros}
                selectedId={selectedId}
                flashId={lastInsertId}
                onSelect={setSelectedId}
                {...(aba === "registros"
                  ? { emptyTitle: "Nenhum registro ainda", emptyHint: "Emergências marcadas como resgatadas ficam guardadas aqui." }
                  : {})}
              />
            )}
          </>
        )}
      </aside>

      <section className="relative min-h-0 bg-slate-900">
        <AlertMap alerts={noMapa} selected={selected} onSelect={setSelectedId} />

        {/* Som: ícone pequeno no canto. Navegadores só tocam áudio depois de um clique. */}
        <button
          type="button"
          onClick={() => (sound.enabled ? sound.disable() : void sound.enable())}
          aria-pressed={sound.enabled}
          aria-label={sound.enabled ? "Desligar som de alerta" : "Ligar som de alerta"}
          title={sound.enabled ? "Som de alerta ligado" : "Ligar som de alerta"}
          className={`press absolute right-3 top-3 z-[1000] flex h-9 w-9 items-center justify-center rounded-full border shadow-lg ${
            sound.enabled
              ? "border-emerald-400/50 bg-slate-900/90 text-emerald-300 hover:bg-slate-800"
              : "border-amber-400/60 bg-slate-900/90 text-amber-300 hover:bg-slate-800"
          }`}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9H4z" />
            {sound.enabled ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}
          </svg>
          {!sound.enabled && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-400" />}
        </button>

        {alerts.length > 0 && !alerts.some((a) => a.lat !== null && a.lon !== null) && (
          <div className="pointer-events-none absolute inset-x-0 top-16 z-[1000] mx-auto w-fit rounded-xl border border-slate-700 bg-slate-950/90 px-5 py-2.5 text-lg text-amber-200 shadow-lg">
            Nenhuma emergência com localização para mostrar no mapa
          </div>
        )}

        <MapLegend />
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
          <div className="flex h-full items-center justify-center p-8 text-center text-xl text-slate-500">
            Escolha uma emergência na lista ou no mapa para ver os detalhes e despachar a equipe.
          </div>
        )}
      </aside>
    </div>
  );
}
