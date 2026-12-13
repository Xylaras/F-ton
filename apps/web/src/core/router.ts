// GERADO por scripts/sync-core.mjs — NÃO EDITE. Fonte: packages/mesh-core/src
import { decodePacket } from './codec';
import {
  DEFAULT_TTL, FORWARD_JITTER_MS, PACKET_MAX_AGE_MS, PROTOCOL_VERSION,
  type AckPacket, type AckStatus, type AlertStatus, type Hop,
  type MeshPacket, type SosPacket, type Via,
} from './types';

export interface NodeContext {
  nodeId: string;
  name: string;
  online: boolean;
  now: number;
  lat: number | null;
  lon: number | null;
  random: () => number;
}

export interface RouterState {
  seen: Record<string, number>;
  outbox: MeshPacket[];
  mySosIds: string[];
  uploaded: string[];
  ackStatus: Record<string, AckStatus>;
}

export type RouterAction =
  | { type: 'UPLOAD'; packet: SosPacket; via: Via }
  | { type: 'SEND'; packet: MeshPacket; toPeer: string | 'ALL'; exceptPeer?: string; delayMs: number }
  | { type: 'NOTIFY_NEARBY_SOS'; packet: SosPacket }
  | { type: 'NOTIFY_ACK'; alertId: string; status: AckStatus }
  | { type: 'LOG'; message: string };

export interface RouterResult {
  state: RouterState;
  actions: RouterAction[];
}

export function createInitialState(): RouterState {
  return { seen: {}, outbox: [], mySosIds: [], uploaded: [], ackStatus: {} };
}

function hop(ctx: NodeContext): Hop {
  return { node: ctx.nodeId, name: ctx.name, t: ctx.now, lat: ctx.lat, lon: ctx.lon };
}

function broadcast(packet: MeshPacket): RouterAction {
  return { type: 'SEND', packet, toPeer: 'ALL', delayMs: 0 };
}

function forward(packet: MeshPacket, exceptPeer: string, ctx: NodeContext): RouterAction {
  const { min, max } = FORWARD_JITTER_MS;
  const delayMs = min + Math.round(ctx.random() * (max - min));
  return { type: 'SEND', packet, toPeer: 'ALL', exceptPeer, delayMs };
}

export function createSos(
  state: RouterState,
  input: Pick<SosPacket, 'id' | 'type' | 'sev' | 'lat' | 'lon' | 'acc' | 'src'>,
  ctx: NodeContext,
): RouterResult & { packet: SosPacket } {
  const packet: SosPacket = {
    ...input, kind: 'SOS', v: PROTOCOL_VERSION, t0: ctx.now, ttl: DEFAULT_TTL,
    origin: ctx.nodeId, hops: [{ ...hop(ctx), lat: input.lat, lon: input.lon }],
  };
  return {
    packet,
    state: {
      ...state,
      seen: { ...state.seen, [packet.id]: ctx.now },
      outbox: [...state.outbox, packet],
      mySosIds: [...state.mySosIds, packet.id],
    },
    actions: [ctx.online ? { type: 'UPLOAD', packet, via: 'DIRETO' } : broadcast(packet)],
  };
}

const rank = { RECEBIDO: 1, DESPACHADO: 2, RESGATADO: 3 };

// O mesmo caminho trata ACKs recebidos, uploads locais e eventos Realtime.
function acceptAck(
  state: RouterState, packet: AckPacket, ctx: NodeContext, fromPeer?: string,
): RouterResult {
  const { id, alertId, status } = packet;
  const previous = state.ackStatus[alertId];
  if (previous && rank[previous] >= rank[status]) return { state, actions: [] };

  const actions: RouterAction[] = [];
  if (state.mySosIds.includes(alertId)) actions.push({ type: 'NOTIFY_ACK', alertId, status });
  if (packet.ttl > 0) {
    actions.push(fromPeer === undefined ? broadcast(packet) : forward(packet, fromPeer, ctx));
  }
  // Reenviar apenas o estado mais recente, mesmo após uma reconexão.
  const outbox = state.outbox.filter(p => (p.kind === 'SOS' ? p.id : p.alertId) !== alertId);
  return {
    state: {
      ...state,
      seen: { ...state.seen, [id]: packet.t },
      ackStatus: { ...state.ackStatus, [alertId]: status },
      outbox: [...outbox, packet],
    },
    actions,
  };
}

function timestamp(p: MeshPacket): number {
  return p.kind === 'SOS' ? p.t0 : p.t;
}

function discard(state: RouterState, message: string): RouterResult {
  return { state, actions: [{ type: 'LOG', message }] };
}

export function receivePacket(
  state: RouterState, text: string, fromPeer: string, ctx: NodeContext,
): RouterResult {
  const p = decodePacket(text);
  if (!p) return discard(state, 'Pacote inválido');
  if (ctx.now - timestamp(p) > PACKET_MAX_AGE_MS) return discard(state, 'Pacote expirado');
  if (state.seen[p.id] !== undefined) return discard(state, 'Pacote duplicado');

  const ttl = Math.max(0, p.ttl - 1);
  if (p.kind === 'ACK') return acceptAck(state, { ...p, ttl }, ctx, fromPeer);

  const packet: SosPacket = { ...p, ttl, hops: [...p.hops, hop(ctx)] };
  const actions: RouterAction[] = [{ type: 'NOTIFY_NEARBY_SOS', packet }];
  const next = { ...state, seen: { ...state.seen, [p.id]: p.t0 } };
  if (!state.ackStatus[p.id]) {
    next.outbox = [...state.outbox, packet];
    if (ctx.online) actions.push({ type: 'UPLOAD', packet, via: 'MESH' });
    else if (ttl > 0) actions.push(forward(packet, fromPeer, ctx));
  }
  return { state: next, actions };
}

export function peerConnected(state: RouterState, peerId: string, ctx: NodeContext): RouterResult {
  const current = pruneExpired(state, ctx);
  return {
    state: current,
    actions: current.outbox.filter(p => p.ttl > 0).map((packet, i) => ({
      type: 'SEND', packet, toPeer: peerId, delayMs: i * 50,
    })),
  };
}

function issueAck(state: RouterState, alertId: string, status: AckStatus, ctx: NodeContext) {
  return acceptAck(state, {
    kind: 'ACK', v: PROTOCOL_VERSION, id: `${alertId}:${status}`,
    alertId, status, ttl: DEFAULT_TTL, t: ctx.now,
  }, ctx);
}

export function uploadSucceeded(state: RouterState, alertId: string, ctx: NodeContext): RouterResult {
  if (state.uploaded.includes(alertId)) return { state, actions: [] };
  return issueAck({ ...state, uploaded: [...state.uploaded, alertId] }, alertId, 'RECEBIDO', ctx);
}

export function uploadFailed(state: RouterState, alertId: string, ctx: NodeContext): RouterResult {
  const packet = state.outbox.find(p => p.kind === 'SOS' && p.id === alertId);
  const retry = packet && packet.ttl > 0 && ctx.now - timestamp(packet) <= PACKET_MAX_AGE_MS;
  return { state, actions: retry && packet ? [broadcast(packet)] : [] };
}

export function statusChanged(
  state: RouterState, alertId: string, status: AlertStatus, ctx: NodeContext,
): RouterResult {
  if (status === 'PENDENTE') return { state, actions: [] };
  return issueAck(state, alertId, status, ctx);
}

export function pruneExpired(state: RouterState, ctx: NodeContext): RouterState {
  const cutoff = ctx.now - PACKET_MAX_AGE_MS;
  const seen = Object.fromEntries(Object.entries(state.seen).filter(([, t]) => t >= cutoff));
  const ackStatus = Object.fromEntries(Object.entries(state.ackStatus)
    .filter(([id, status]) => seen[`${id}:${status}`] !== undefined));
  const active = (id: string) => seen[id] !== undefined || ackStatus[id] !== undefined;
  return {
    seen, ackStatus,
    outbox: state.outbox.filter(p => timestamp(p) >= cutoff),
    mySosIds: state.mySosIds.filter(active),
    uploaded: state.uploaded.filter(active),
  };
}
