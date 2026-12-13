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
  const { connection, error, applyLocal, lastInsertId } = live;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const sound = useBeep();
  const [presentation, setPresentation] = useState(false);

  // Alerta novo pelo Realtime: seleciona sozinho (o mapa enquadra) e destaca o cartão.
  const [seenInsertId, setSeenInsertId] = useState(lastInsertId);
  if (lastInsertId !== seenInsertId) {
    setSeenInsertId(lastInsertId);
    if (lastInsertId) setSelectedId(lastInsertId);
  }

  // Bipe a cada alerta novo (só toca depois de "Ativar som").
  const { beep } = sound;
  useEffect(() => {
    if (lastInsertId) beep();
  }, [lastInsertId, beep]);

  function togglePresentation() {
    const next = !presentation;
    document.documentElement.classList.toggle("modo-apresentacao", next);
    setPresentation(next);
  }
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
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Lista de alertas">
            {demo && <span className="mr-1 rounded bg-amber-500 px-2 py-0.5 text-base font-bold text-slate-950">DEMO</span>}
            <button
              type="button"
              role="tab"
              aria-selected={aba === "ativas"}
              onClick={() => setAba("ativas")}
              className={`rounded-lg px-3 py-1 text-xl font-bold transition-colors ${
                aba === "ativas" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Emergências <span className="text-slate-400">({ativas.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aba === "registros"}
              onClick={() => setAba("registros")}
              className={`rounded-lg px-3 py-1 text-base font-semibold transition-colors ${
                aba === "registros" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Registros <span className="text-slate-500">({registros.length})</span>
            </button>
            {pending > 0 && <span className="ml-1 text-lg font-bold text-red-400">{pending} {pending === 1 ? "pendente" : "pendentes"}</span>}
          </div>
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

        <div className="absolute right-3 top-3 z-[1000] flex gap-2">
          <button
            type="button"
            onClick={() => (sound.enabled ? sound.disable() : void sound.enable())}
            aria-pressed={sound.enabled}
            className={`rounded-lg px-4 py-2 text-lg font-semibold shadow-lg transition-colors ${
              sound.enabled
                ? "bg-emerald-600 text-white hover:bg-emerald-500"
                : "animate-pulse bg-amber-500 text-slate-950 hover:bg-amber-400"
            }`}
          >
            {sound.enabled ? "🔊 Som ligado" : "🔇 Ativar som"}
          </button>
          <button
            type="button"
            onClick={togglePresentation}
            aria-pressed={presentation}
            className={`rounded-lg px-4 py-2 text-lg font-semibold shadow-lg transition-colors ${
              presentation ? "bg-cyan-500 text-slate-950 hover:bg-cyan-400" : "bg-slate-800 text-slate-100 hover:bg-slate-700"
            }`}
          >
            {presentation ? "Sair da apresentação" : "Modo apresentação"}
          </button>
        </div>

        {alerts.length > 0 && !alerts.some((a) => a.lat !== null && a.lon !== null) && (
          <div className="pointer-events-none absolute inset-x-0 top-20 z-[1000] mx-auto w-fit rounded-xl bg-slate-950/90 px-6 py-3 text-xl text-amber-300">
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
          <div className="flex h-full items-center justify-center p-6 text-center text-2xl text-slate-400">
            Selecione uma emergência na lista ou no mapa
          </div>
        )}
      </aside>
    </div>
  );
}
