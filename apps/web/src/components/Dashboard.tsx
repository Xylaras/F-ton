"use client";

import { useState } from "react";
import AlertList from "@/components/AlertList";
import { useAlerts, type AlertsConnection } from "@/hooks/useAlerts";

const CONNECTION_LABEL: Record<AlertsConnection, { text: string; dot: string }> = {
  "sem-config": { text: "Supabase não configurado", dot: "bg-amber-500" },
  conectando: { text: "Conectando…", dot: "bg-slate-400 animate-pulse" },
  "ao-vivo": { text: "Ao vivo", dot: "bg-emerald-500" },
  erro: { text: "Sem conexão", dot: "bg-red-500" },
};

export default function Dashboard() {
  const { alerts, connection, error } = useAlerts();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const pending = alerts.filter((a) => a.status === "PENDENTE").length;
  const conn = CONNECTION_LABEL[connection];

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[28rem_1fr_26rem]">
      <aside className="flex min-h-0 flex-col border-r border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <h2 className="text-xl font-bold">
            Emergências <span className="text-slate-400">({alerts.length})</span>
            {pending > 0 && <span className="ml-2 text-red-400">{pending} pendentes</span>}
          </h2>
          <span className="flex items-center gap-2 text-base text-slate-300" title={error ?? undefined}>
            <span className={`h-3 w-3 rounded-full ${conn.dot}`} />
            {conn.text}
          </span>
        </div>
        {connection === "sem-config" ? (
          <p className="p-6 text-lg text-amber-300">
            Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY em apps/web/.env.local.
          </p>
        ) : (
          <AlertList alerts={alerts} selectedId={selectedId} onSelect={setSelectedId} />
        )}
      </aside>

      {/* C3: mapa Leaflet */}
      <section className="flex items-center justify-center bg-slate-900/40 text-xl text-slate-500">Mapa (C3)</section>

      {/* C4: detalhe, linha do tempo e despacho */}
      <aside className="flex items-center justify-center border-l border-slate-800 p-6 text-center text-xl text-slate-500">
        {selectedId ? "Detalhe (C4)" : "Selecione uma emergência"}
      </aside>
    </div>
  );
}
