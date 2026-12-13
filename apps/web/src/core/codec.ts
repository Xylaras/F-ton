// GERADO por scripts/sync-core.mjs — NÃO EDITE. Fonte: packages/mesh-core/src
import { z } from 'zod';
import { DEFAULT_TTL, ENDPOINT_PREFIX, PROTOCOL_VERSION } from './types';
import type { EndpointInfo, MeshPacket } from './types';

const nodeId = z.string().regex(/^[0-9a-f]{8}$/i);
const time = z.int().min(0).max(8_640_000_000_000_000);
const location = {
  lat: z.number().min(-90).max(90).nullable(),
  lon: z.number().min(-180).max(180).nullable(),
};
const common = {
  v: z.literal(PROTOCOL_VERSION),
  ttl: z.int().min(0).max(DEFAULT_TTL),
};
const hop = z.object({ node: nodeId, name: z.string(), t: time, ...location });
const sos = z.object({
  ...common,
  kind: z.literal('SOS'),
  id: z.uuidv4(),
  t0: time,
  type: z.enum(['TRAUMA', 'CLINICO', 'PRESO']),
  sev: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
  ...location,
  acc: z.number().nonnegative().nullable(),
  src: z.enum(['GNSS', 'CACHE', 'NONE']),
  origin: nodeId,
  hops: z.array(hop).min(1).max(DEFAULT_TTL + 1),
}).refine(p => p.hops[0]?.node === p.origin);

const ack = z.object({
  ...common,
  kind: z.literal('ACK'),
  id: z.string(),
  alertId: z.uuidv4(),
  status: z.enum(['RECEBIDO', 'DESPACHADO', 'RESGATADO']),
  t: time,
}).refine(p => p.id === `${p.alertId}:${p.status}`);

const packet = z.discriminatedUnion('kind', [sos, ack]);

export function encodePacket(p: MeshPacket): string {
  return JSON.stringify(p);
}

export function decodePacket(text: string): MeshPacket | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  const result = packet.safeParse(value);
  return result.success ? result.data : null;
}

const endpoint = z.tuple([z.literal(ENDPOINT_PREFIX), z.enum(['A', 'B', 'C', 'X']), nodeId]);

export function encodeEndpointName(info: EndpointInfo): string {
  return `${ENDPOINT_PREFIX}|${info.role}|${info.nodeId}`;
}

export function parseEndpointName(name: string): EndpointInfo | null {
  const parsed = endpoint.safeParse(name.split('|'));
  if (!parsed.success) return null;
  const [, role, id] = parsed.data;
  return { role, nodeId: id };
}
