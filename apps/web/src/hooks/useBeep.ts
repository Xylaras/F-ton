"use client";

import { useCallback, useRef, useState } from "react";

/** Dois toques curtos e agudos (alarme de central), repetidos `times` vezes. */
function playAlarm(ctx: AudioContext, times = 1) {
  const start = ctx.currentTime + 0.02;
  const offsets = Array.from({ length: times }, (_, r) => [r * 0.55, r * 0.55 + 0.22]).flat();
  offsets.forEach((offset, j) => {
    const i = j % 2;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = i === 0 ? 880 : 1175;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.25, start + offset + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start + offset);
    osc.stop(start + offset + 0.2);
  });
}

/**
 * Bipe com Web Audio. O navegador só libera áudio depois de um clique,
 * por isso o botão "Ativar som" chama `enable()`.
 */
export function useBeep() {
  const ctxRef = useRef<AudioContext | null>(null);
  const enabledRef = useRef(false);
  const [enabled, setEnabled] = useState(false);

  const enable = useCallback(async () => {
    const ctx = ctxRef.current ?? new AudioContext();
    ctxRef.current = ctx;
    await ctx.resume();
    enabledRef.current = true;
    setEnabled(true);
    playAlarm(ctx); // confirma que o som está funcionando
  }, []);

  const disable = useCallback(() => {
    enabledRef.current = false;
    setEnabled(false);
  }, []);

  /** Estável: pode ir em dependências de efeito sem disparar ao ligar o som. `times` = repetições do alarme. */
  const beep = useCallback((times = 1) => {
    const ctx = ctxRef.current;
    if (enabledRef.current && ctx) playAlarm(ctx, times);
  }, []);

  return { enabled, enable, disable, beep };
}
