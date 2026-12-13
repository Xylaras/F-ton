import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

import type { LocationSource } from '../core';

export interface Fix {
  lat: number | null;
  lon: number | null;
  acc: number | null;
  src: LocationSource;
  at: number | null; // epoch ms da leitura
}

const KEY = 'apg:lastFix';
const TIMEOUT_MS = 5000; // limite do plano para o SOS
const FRESH_MS = 20_000; // leitura do acompanhamento contínuo ainda "atual"
const GOOD_ACC_M = 30; // precisão boa o bastante para usar na hora
const NO_FIX: Fix = { lat: null, lon: null, acc: null, src: 'NONE', at: null };

let best: Fix | null = null; // melhor leitura recente (src 'GNSS')
let saveTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Aceita uma leitura nova se for mais precisa que a atual ou se a atual já
 * envelheceu. Evita que uma posição aproximada por Wi-Fi/antena (centenas de
 * metros) substitua uma leitura boa de GPS feita há poucos segundos.
 */
function consider(pos: Location.LocationObject): Fix {
  const fix: Fix = {
    lat: pos.coords.latitude,
    lon: pos.coords.longitude,
    acc: pos.coords.accuracy,
    src: 'GNSS',
    at: pos.timestamp,
  };
  const cur = best;
  const curAge = cur?.at ? fix.at! - cur.at : Infinity;
  const better = (fix.acc ?? Infinity) <= (cur?.acc ?? Infinity);
  if (!cur || better || curAge > FRESH_MS) {
    best = fix;
    if (!saveTimer) {
      saveTimer = setTimeout(() => {
        saveTimer = null;
        if (best) void AsyncStorage.setItem(KEY, JSON.stringify(best));
      }, 2000);
    }
  }
  return best ?? fix;
}

async function loadSaved(): Promise<Fix | null> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Fix;
  } catch {
    return null;
  }
}

function timeout(ms: number): Promise<null> {
  return new Promise(resolve => setTimeout(() => resolve(null), ms));
}

async function granted(): Promise<boolean> {
  try {
    return (await Location.getForegroundPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/**
 * Posição para o SOS: usa a leitura contínua se estiver atual e precisa;
 * senão tenta o GPS por até 5 s; senão a última salva (src 'CACHE'); senão 'NONE'.
 */
export async function getPosition(): Promise<Fix> {
  const now = Date.now();
  if (best?.at && now - best.at < FRESH_MS && (best.acc ?? Infinity) <= GOOD_ACC_M) return best;
  if (await granted()) {
    try {
      const pos = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest }),
        timeout(TIMEOUT_MS),
      ]);
      if (pos) return consider(pos);
    } catch {
      // sem GPS agora: cai no cache
    }
  }
  if (best?.at && now - best.at < FRESH_MS) return best;
  const last = best ?? (await loadSaved());
  return last ? { ...last, src: 'CACHE' } : NO_FIX;
}

/** Posição para os saltos (não bloqueia): a melhor leitura conhecida. */
export function cachedPosition(): Fix {
  return best ?? NO_FIX;
}

/**
 * Acompanha o GPS enquanto o app está aberto (a tela fica sempre acesa).
 * Tenta iniciar de novo a cada 15 s até a permissão ser concedida.
 * Retorna função para parar.
 */
export function startLocationWatch(onFix: (f: Fix) => void): () => void {
  let stopped = false;
  let sub: Location.LocationSubscription | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;

  const start = async () => {
    if (stopped) return;
    if (!(await granted())) {
      retry = setTimeout(() => void start(), 15_000);
      return;
    }
    try {
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Highest, timeInterval: 5000, distanceInterval: 0 },
        pos => onFix(consider(pos)),
      );
      if (stopped) sub.remove();
    } catch {
      retry = setTimeout(() => void start(), 15_000);
    }
  };

  void loadSaved().then(saved => {
    if (saved && !best) onFix({ ...saved, src: 'CACHE' });
    void start();
  });

  return () => {
    stopped = true;
    if (retry) clearTimeout(retry);
    sub?.remove();
  };
}
