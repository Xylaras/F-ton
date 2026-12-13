// GERADO por scripts/sync-core.mjs — NÃO EDITE. Fonte: packages/mesh-core/src
import type { AlertInsert, AlertRow, GScale, SosPacket, Via } from './types';

export function toAlertInsert(p: SosPacket, gatewayNode: string, via: Via): AlertInsert {
  return {
    id: p.id,
    type: p.type,
    severity: p.sev,
    lat: p.lat,
    lon: p.lon,
    acc_m: p.acc === null ? null : Math.round(p.acc),
    loc_src: p.src,
    t0: new Date(p.t0).toISOString(),
    via,
    origin_node: p.origin,
    gateway_node: gatewayNode,
    hops: p.hops,
  };
}

export function gScaleFromKp(kp: number | null): GScale {
  if (kp === null) return 0;
  if (kp >= 9) return 5;
  return Math.min(4, Math.max(0, Math.round(kp) - 4)) as GScale;
}

export function latencyMs(row: Pick<AlertRow, 't0' | 'received_at'>): number {
  return Date.parse(row.received_at) - Date.parse(row.t0);
}
