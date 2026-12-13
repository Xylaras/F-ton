import type { AckPacket, SosPacket } from '../src/types';

export const input = {
  id: 'e513b521-7abd-41ba-a40b-ad4bc1887bcc',
  type: 'TRAUMA', sev: 3, lat: -23.5, lon: -46.6, acc: 2.7, src: 'GNSS',
} as const;
export const now = 1700000000000;
export const sos: SosPacket = {
  ...input, kind: 'SOS', v: 1, t0: now, ttl: 10, origin: 'aaaaaaaa',
  hops: [{ node: 'aaaaaaaa', name: 'Vítima', t: now, lat: input.lat, lon: input.lon }],
};
export const ack: AckPacket = {
  kind: 'ACK', v: 1, alertId: input.id, status: 'RECEBIDO',
  id: input.id + ':RECEBIDO', t: now + 100, ttl: 10,
};
