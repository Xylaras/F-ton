import type { AlertRow, AlertStatus } from "@/core/types";
import { getSupabase } from "@/lib/supabase";

const ORDER: Record<AlertStatus, number> = { PENDENTE: 0, DESPACHADO: 1, RESGATADO: 2 };

/** Status só avança (PENDENTE < DESPACHADO < RESGATADO), igual ao ACK da malha. */
export function canAdvance(from: AlertStatus, to: AlertStatus): boolean {
  return ORDER[to] > ORDER[from];
}

/**
 * Grava o novo status no Supabase. Só `status` e `status_updated_at`
 * (as únicas colunas liberadas para a chave publicável).
 */
export async function updateAlertStatus(id: string, status: AlertStatus, statusUpdatedAt: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase não configurado");
  const { data, error } = await supabase
    .from("alerts")
    .update({ status, status_updated_at: statusUpdatedAt })
    .eq("id", id)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error("Alerta não encontrado no banco");
}

export function withStatus(alert: AlertRow, status: AlertStatus, at: string): AlertRow {
  return { ...alert, status, status_updated_at: at };
}
