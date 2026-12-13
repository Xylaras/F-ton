"use client";

import { useSyncExternalStore } from "react";
import type { AvisoInmet } from "@/lib/clima";

/**
 * O que o mapa do painel mostra dos avisos climáticos: um aviso escolhido no cabeçalho
 * ou a visão geral com todos os avisos em vigor. O cabeçalho e o mapa ficam em árvores
 * diferentes do React; este pequeno store liga os dois sem passar props pelo layout.
 */
export type FocoClima = { modo: "um"; aviso: AvisoInmet } | { modo: "todos"; avisos: AvisoInmet[] } | null;

let foco: FocoClima = null;
const listeners = new Set<() => void>();

function set(next: FocoClima) {
  foco = next;
  for (const listener of listeners) listener();
}

export function focarAviso(aviso: AvisoInmet | null) {
  set(aviso ? { modo: "um", aviso } : null);
}

export function mostrarTodos(avisos: AvisoInmet[]) {
  set({ modo: "todos", avisos });
}

export function limparFoco() {
  set(null);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useFocoClima(): FocoClima {
  return useSyncExternalStore(
    subscribe,
    () => foco,
    () => null,
  );
}
