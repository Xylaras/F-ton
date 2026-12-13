"use client";

import { useCallback, useEffect, useState } from "react";
import type { KpResponse } from "@/core";
import { getPublicSupabaseClient } from "@/lib/kp";

const EMPTY_KP: KpResponse = { kp: null, gScale: 0, observedAt: null, source: "FALLBACK", readiness: false };

export function useKp() {
  const [data, setData] = useState<KpResponse>(EMPTY_KP);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const result = await fetch("/api/kp", { cache: "no-store" });
      if (!result.ok) throw new Error(`API Kp respondeu ${result.status}`);
      setData((await result.json()) as KpResponse);
      setError(null);
    } catch {
      setError("Não foi possível atualizar o índice Kp");
    } finally {
      setLoading(false);
    }
  }, []);

  const setOverride = useCallback(async (kp: number | null) => {
    const supabase = getPublicSupabaseClient();
    if (!supabase) throw new Error("Supabase não configurado");
    const { error: updateError } = await supabase
      .from("system_state")
      .update({ kp_override: kp, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (updateError) throw updateError;
    await refresh();
  }, [refresh]);

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), 30_000);
    const supabase = getPublicSupabaseClient();
    const channel = supabase
      ?.channel("kp-system-state")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "system_state", filter: "id=eq.1" }, () => {
        void refresh();
      })
      .subscribe();

    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
      if (channel && supabase) void supabase.removeChannel(channel);
    };
  }, [refresh]);

  return { data, loading, error, refresh, setOverride, canOverride: getPublicSupabaseClient() !== null };
}
