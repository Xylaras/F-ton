import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, hasSupabase } from '../config';
import type { AlertInsert, AlertStatus } from '../core';

let client: SupabaseClient | null = null;

function getClient(): SupabaseClient | null {
  if (!hasSupabase) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return client;
}

const RETRY_DELAYS_MS = [2000, 5000, 10000];
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export type InsertResult = { ok: true; duplicate: boolean } | { ok: false; error: string };

async function insertOnce(row: AlertInsert): Promise<InsertResult> {
  const sb = getClient();
  if (!sb) return { ok: false, error: 'Supabase não configurado (.env)' };
  try {
    const { error, status } = await sb.from('alerts').insert(row);
    if (!error) return { ok: true, duplicate: false };
    // Já entregue por outro gateway = sucesso (CONTRACT §3).
    if (error.code === '23505' || status === 409) return { ok: true, duplicate: true };
    return { ok: false, error: `${error.code ?? status}: ${error.message}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Insert com 1 tentativa + 3 novas tentativas (2 s, 5 s, 10 s). */
export async function insertAlert(row: AlertInsert, log: (m: string) => void): Promise<InsertResult> {
  let result = await insertOnce(row);
  for (const delay of RETRY_DELAYS_MS) {
    if (result.ok) return result;
    log(`Upload falhou (${result.error}); nova tentativa em ${delay / 1000} s`);
    await sleep(delay);
    result = await insertOnce(row);
  }
  return result;
}

const STATUSES: ReadonlyArray<AlertStatus> = ['PENDENTE', 'DESPACHADO', 'RESGATADO'];

/** Assina UPDATE em alerts (status vindo do painel). Retorna função para cancelar. */
export function subscribeStatusUpdates(
  onUpdate: (alertId: string, status: AlertStatus) => void,
  log: (m: string) => void,
): () => void {
  const sb = getClient();
  if (!sb) return () => {};
  const channel = sb
    .channel('apg-alerts-status')
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'alerts' }, payload => {
      const row = payload.new as { id?: unknown; status?: unknown };
      if (typeof row.id === 'string' && STATUSES.includes(row.status as AlertStatus)) {
        onUpdate(row.id, row.status as AlertStatus);
      }
    })
    .subscribe(status => log(`Realtime: ${status}`));
  return () => {
    void sb.removeChannel(channel);
  };
}
