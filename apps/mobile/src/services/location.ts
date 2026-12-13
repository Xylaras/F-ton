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
const TIMEOUT_MS = 5000;
const NO_FIX: Fix = { lat: null, lon: null, acc: null, src: 'NONE', at: null };

let cached: Fix | null = null; // última leitura GNSS boa (guardada com src 'GNSS')

async function loadCached(): Promise<Fix | null> {
  if (cached) return cached;
  const raw = await AsyncStorage.getItem(KEY);
  if (raw) {
    try {
      cached = JSON.parse(raw) as Fix;
    } catch {
      cached = null;
    }
  }
  return cached;
}

function timeout(ms: number): Promise<null> {
  return new Promise(resolve => setTimeout(() => resolve(null), ms));
}

async function readGnss(): Promise<Fix | null> {
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      timeout(TIMEOUT_MS),
    ]);
    if (!pos) return null;
    const fix: Fix = {
      lat: pos.coords.latitude,
      lon: pos.coords.longitude,
      acc: pos.coords.accuracy,
      src: 'GNSS',
      at: pos.timestamp,
    };
    cached = fix;
    await AsyncStorage.setItem(KEY, JSON.stringify(fix));
    return fix;
  } catch {
    return null;
  }
}

/** Posição atual em até 5 s; senão a última salva (src 'CACHE'); senão 'NONE'. */
export async function getPosition(): Promise<Fix> {
  const fresh = await readGnss();
  if (fresh) return fresh;
  const last = await loadCached();
  return last ? { ...last, src: 'CACHE' } : NO_FIX;
}

/** Posição para os saltos (não bloqueia): só o cache. */
export function cachedPosition(): Fix {
  return cached ?? NO_FIX;
}

/** Atualiza o cache periodicamente. Retorna função para parar. */
export function startLocationRefresh(intervalMs: () => number, onFix: (f: Fix) => void): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const tick = async () => {
    const fix = await getPosition();
    if (stopped) return;
    onFix(fix);
    timer = setTimeout(tick, intervalMs());
  };
  void loadCached().then(f => f && onFix({ ...f, src: 'CACHE' })).then(tick);
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
}
