"use client";

import { useSyncExternalStore } from "react";
import { TEMA_CLASSE, TEMA_KEY } from "@/lib/themeScript";

/** Tema do site. Escuro é o padrão (telão); o claro é opcional e fica salvo no navegador. */
export type Tema = "escuro" | "claro";

const KEY = TEMA_KEY;
const CLASSE = TEMA_CLASSE;
const listeners = new Set<() => void>();

function atual(): Tema {
  return document.documentElement.classList.contains(CLASSE) ? "claro" : "escuro";
}

export function setTema(tema: Tema) {
  const html = document.documentElement;
  html.classList.toggle(CLASSE, tema === "claro");
  html.style.colorScheme = tema === "claro" ? "light" : "dark";
  try {
    localStorage.setItem(KEY, tema);
  } catch {
    // navegador sem localStorage: o tema vale só até recarregar
  }
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTema(): Tema {
  return useSyncExternalStore(subscribe, atual, () => "escuro");
}
