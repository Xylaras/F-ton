"use client";

import { useCallback, useEffect, useState } from "react";
import type { AlertRow, Severity } from "@/core/types";
import { severityOf } from "@/lib/alertFormat";
import { getSupabase } from "@/lib/supabase";

export type AlertsConnection = "sem-config" | "conectando" | "ao-vivo" | "erro";

const LIMIT = 200;

function sortAndCap(rows: AlertRow[]): AlertRow[] {
  return [...rows].sort((a, b) => Date.parse(b.received_at) - Date.parse(a.received_at)).slice(0, LIMIT);
}

/** Junta linhas por id; a versão com status_updated_at mais novo vence. */
function merge(current: AlertRow[], incoming: AlertRow[]): AlertRow[] {
  const byId = new Map(current.map((r) => [r.id, r]));
  for (const row of incoming) {
    const prev = byId.get(row.id);
    const prevT = prev?.status_updated_at ? Date.parse(prev.status_updated_at) : -1;
    const nextT = row.status_updated_at ? Date.parse(row.status_updated_at) : -1;
    if (!prev || nextT >= prevT) byId.set(row.id, row);
  }
  return sortAndCap([...byId.values()]);
}

/**
 * 200 alertas mais recentes por received_at + INSERT/UPDATE do Realtime.
 * `lastInsertId` é o último id que chegou pelo Realtime (para bipe/destaque);
 * `lastInsert` traz também a gravidade dele (bipe mais insistente no nível 3).
 */
export function useAlerts() {
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [connection, setConnection] = useState<AlertsConnection>(() =>
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ? "conectando" : "sem-config",
  );
  const [error, setError] = useState<string | null>(null);
  const [lastInsert, setLastInsert] = useState<{ id: string; severity: Severity } | null>(null);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    let cancelled = false;

    // Assina antes de buscar: nada se perde entre a busca e o início do Realtime.
    const channel = supabase
      .channel("painel-alerts")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "alerts" }, (payload) => {
        const row = payload.new as AlertRow;
        setAlerts((cur) => merge(cur, [row]));
        setLastInsert({ id: row.id, severity: severityOf(row) });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "alerts" }, (payload) => {
        setAlerts((cur) => merge(cur, [payload.new as AlertRow]));
      })
      .subscribe((status, err) => {
        if (cancelled) return;
        if (status === "SUBSCRIBED") setConnection("ao-vivo");
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setConnection("erro");
          setError(err?.message ?? "Falha no tempo real");
        } else if (status === "CLOSED") setConnection("conectando");
      });

    supabase
      .from("alerts")
      .select("*")
      .order("received_at", { ascending: false })
      .limit(LIMIT)
      .then(({ data, error: qErr }) => {
        if (cancelled) return;
        if (qErr) {
          setConnection("erro");
          setError(qErr.message);
          return;
        }
        setAlerts((cur) => merge(cur, (data ?? []) as AlertRow[]));
      });

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, []);

  /** Substitui a linha localmente (despacho otimista e desfazer em caso de erro). */
  const applyLocal = useCallback((row: AlertRow) => {
    setAlerts((cur) => sortAndCap([...cur.filter((r) => r.id !== row.id), row]));
  }, []);

  return { alerts, connection, error, lastInsert, lastInsertId: lastInsert?.id ?? null, applyLocal };
}
