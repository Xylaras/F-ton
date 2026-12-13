"use client";

import { useSyncExternalStore } from "react";
import type { AvisoInmet } from "@/lib/clima";

/**
 * Aviso climático em foco no mapa. O cartão fica no cabeçalho e o mapa no painel,
 * em árvores diferentes do React: este pequeno store liga os dois sem passar props pelo layout.
 */
let foco: AvisoInmet | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function focarAviso(aviso: AvisoInmet | null) {
  foco = aviso;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAvisoEmFoco(): AvisoInmet | null {
  return useSyncExternalStore(
    subscribe,
    () => foco,
    () => null,
  );
}
