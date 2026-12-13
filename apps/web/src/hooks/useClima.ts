"use client";

import { useCallback, useEffect, useState } from "react";
import type { ClimaResponse } from "@/lib/clima";

const INTERVAL_MS = 5 * 60_000; // as fontes atualizam em minutos, não em segundos

export function useClima() {
  const [data, setData] = useState<ClimaResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/clima", { cache: "no-store" });
      if (!res.ok) throw new Error(`API de clima respondeu ${res.status}`);
      setData((await res.json()) as ClimaResponse);
      setError(null);
    } catch {
      setError("Não foi possível atualizar as condições climáticas");
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), INTERVAL_MS);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [refresh]);

  return { data, error, refresh };
}
