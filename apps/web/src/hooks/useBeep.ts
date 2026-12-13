"use client";

import { useCallback, useRef, useState } from "react";

/** Dois toques curtos e agudos (alarme de central). */
function playAlarm(ctx: AudioContext) {
  const start = ctx.currentTime + 0.02;
  [0, 0.22].forEach((offset, i) => {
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

  /** Estável: pode ir em dependências de efeito sem disparar ao ligar o som. */
  const beep = useCallback(() => {
    const ctx = ctxRef.current;
    if (enabledRef.current && ctx) playAlarm(ctx);
  }, []);

  return { enabled, enable, disable, beep };
}
