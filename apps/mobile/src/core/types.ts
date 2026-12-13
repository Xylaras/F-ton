// GERADO por scripts/sync-core.mjs — NÃO EDITE. Fonte: packages/mesh-core/src
// CONTRATO CONGELADO — mudanças só com acordo do time e atualização do CONTRACT.md.
// Fonte única dos tipos usados pelo app (apps/mobile), pelo painel (apps/web) e pelo simulador.
// Tempos sempre em epoch MILISSEGUNDOS no pacote; ISO 8601 no banco.

export const PROTOCOL_VERSION = 1 as const;
export const DEFAULT_TTL = 10;
export const PACKET_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const FORWARD_JITTER_MS = { min: 200, max: 1000 } as const;
export const ENDPOINT_PREFIX = 'APG';
export const KP_READINESS_THRESHOLD = 5; // Kp >= 5 (G1) liga o modo prontidão

export type EmergencyType = 'TRAUMA' | 'CLINICO' | 'PRESO';
export type Severity = 1 | 2 | 3; // 1 leve, 2 grave, 3 risco de morte
export type LocationSource = 'GNSS' | 'CACHE' | 'NONE';
export type AlertStatus = 'PENDENTE' | 'DESPACHADO' | 'RESGATADO';
export type AckStatus = 'RECEBIDO' | 'DESPACHADO' | 'RESGATADO';
export type Via = 'DIRETO' | 'MESH';
export type DemoRole = 'A' | 'B' | 'C' | 'X'; // X = sem restrição de topologia
export type GScale = 0 | 1 | 2 | 3 | 4 | 5;

/** Um nó por onde o SOS passou. hops[0] é sempre a vítima. */
export interface Hop {
  node: string; // nodeId curto do aparelho (8 caracteres hex)
  name: string; // nome de exibição, ex.: "Celular B"
  t: number; // epoch ms em que o nó recebeu (ou criou) o pacote
  lat: number | null;
  lon: number | null;
}

export interface SosPacket {
  kind: 'SOS';
  v: typeof PROTOCOL_VERSION;
  id: string; // uuid v4, gerado na vítima; é também o id da linha no banco
  t0: number; // epoch ms do aperto do botão
  type: EmergencyType;
  sev: Severity;
  lat: number | null;
  lon: number | null;
  acc: number | null; // raio de precisão em metros
  src: LocationSource;
  ttl: number; // saltos restantes
  origin: string; // nodeId da vítima
  hops: Hop[];
}

export interface AckPacket {
  kind: 'ACK';
  v: typeof PROTOCOL_VERSION;
  id: string; // determinístico: `${alertId}:${status}` (dois gateways geram o mesmo id)
  alertId: string;
  status: AckStatus;
  t: number; // epoch ms
  ttl: number;
}

export type MeshPacket = SosPacket | AckPacket;

/** Linha de public.alerts como o painel lê. */
export interface AlertRow {
  id: string;
  type: EmergencyType;
  severity: Severity;
  lat: number | null;
  lon: number | null;
  acc_m: number | null;
  loc_src: LocationSource;
  t0: string; // ISO
  received_at: string; // ISO, definido pelo banco
  via: Via;
  origin_node: string;
  gateway_node: string;
  hops: Hop[];
  hop_count: number; // coluna gerada = hops.length - 1
  status: AlertStatus;
  status_updated_at: string | null;
}

/** O que o gateway envia no insert. */
export type AlertInsert = Omit<AlertRow, 'received_at' | 'hop_count' | 'status' | 'status_updated_at'>;

/** Resposta de GET /api/kp (apps/web). */
export interface KpResponse {
  kp: number | null;
  gScale: GScale;
  observedAt: string | null; // ISO
  source: 'NOAA' | 'OVERRIDE' | 'FALLBACK';
  readiness: boolean; // kp >= KP_READINESS_THRESHOLD
}

/** Nome anunciado no Nearby: `APG|<role>|<nodeId>` */
export interface EndpointInfo {
  role: DemoRole;
  nodeId: string;
}

/** Topologia forçada do palco: quem aceita conexão de quem. */
export const DEMO_TOPOLOGY: Record<Exclude<DemoRole, 'X'>, ReadonlyArray<DemoRole>> = {
  A: ['B'],
  B: ['A', 'C'],
  C: ['B'],
};
