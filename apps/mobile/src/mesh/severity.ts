// Nível de perigo escolhido pela vítima e a política do "aviso de suporte".
// O aviso é uma mensagem só entre apps (não é MeshPacket, não passa pelo roteador):
//   texto `HELP|<sev>|<SosPacket em JSON>` enviado a até HELP_MAX_PEERS vizinhos conectados.
// O SOS em si continua indo pela malha na hora, como manda o núcleo.
// O nível também vai no próprio SOS (`SosPacket.sev`, contrato v3) e no banco (`alerts.severity`).
import type { Severity } from '../core';

export type { Severity };

export const HELP_MAX_PEERS = 4;

/** Quanto tempo depois do SOS o aviso de suporte sai para os vizinhos. */
export const HELP_DELAY_MS: Record<Severity, number> = {
  3: 0, // risco de morte: na hora, mesmo online
  2: 5 * 60 * 1000, // grave: depois de 5 min
  1: 10 * 60 * 1000, // leve: depois de 10 min
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  1: 'Leve',
  2: 'Grave',
  3: 'Risco de morte',
};

export const SEVERITY_EXAMPLES: Record<Severity, string> = {
  1: 'Ex.: dedo quebrado, gripe leve, sem remédios.',
  2: 'Ex.: braço quebrado, muito doente mas com alguns remédios.',
  3: 'Ex.: hemorragia, fratura exposta, muito doente sem remédios.',
};

export function isSeverity(v: unknown): v is Severity {
  return v === 1 || v === 2 || v === 3;
}

/** Distância aproximada em metros (haversine). */
export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
