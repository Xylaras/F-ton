import { expect, test } from 'vitest';
import { encodePacket } from '../src/codec';
import {
  createInitialState, createSos, peerConnected, pruneExpired, receivePacket,
  statusChanged, uploadFailed, uploadSucceeded, type NodeContext, type RouterResult,
} from '../src/router';
import { PACKET_MAX_AGE_MS } from '../src/types';
import { ack, input, now, sos } from './fixtures';

const a: NodeContext = {
  nodeId: 'aaaaaaaa', name: 'Vítima', now, online: false,
  lat: input.lat, lon: input.lon, random: () => 0.5,
};
const b = { ...a, name: 'B', nodeId: 'bbbbbbbb', now: now + 50, lat: null, lon: null };
const c = { ...b, name: 'C', nodeId: 'cccccccc', now: now + 100, online: true };
const initial = createInitialState();

test('SOS direto, falha, confirmação local e atualização do painel', () => {
  const direct = createSos(initial, input, { ...a, online: true });
  expect(direct.packet).toEqual(sos);
  expect(direct.actions).toEqual([{ type: 'UPLOAD', packet: sos, via: 'DIRETO' }]);
  expect(direct.state).toMatchObject({ outbox: [sos], mySosIds: [sos.id], seen: { [sos.id]: now } });
  expect(uploadFailed(direct.state, sos.id, a).actions).toEqual([
    { type: 'SEND', packet: sos, toPeer: 'ALL', delayMs: 0 },
  ]);
  const success = uploadSucceeded(direct.state, sos.id, { ...a, now: ack.t });
  expect(success.actions).toContainEqual({ type: 'NOTIFY_ACK', alertId: sos.id, status: 'RECEBIDO' });
  expect(success.state.uploaded).toEqual([sos.id]);
  expect(success.state.outbox).toEqual([ack]);
  expect(uploadFailed(success.state, sos.id, a).actions).toEqual([]);
  expect(statusChanged(success.state, sos.id, 'PENDENTE', a).actions).toEqual([]);
  const dispatched = statusChanged(success.state, sos.id, 'DESPACHADO', a);
  expect(dispatched.actions).toContainEqual({ type: 'NOTIFY_ACK', alertId: sos.id, status: 'DESPACHADO' });
  expect(statusChanged(dispatched.state, sos.id, 'DESPACHADO', a).actions).toEqual([]);
  expect(initial).toEqual(createInitialState());
  expect(direct.state.outbox).toEqual([sos]);
});

test('invalidados, vencidos e duplicados geram apenas logs', () => {
  const created = createSos(initial, input, a);
  for (const result of [
    receivePacket(initial, '!', 'A', b),
    receivePacket(initial, encodePacket(sos), 'A', { ...b, now: now + PACKET_MAX_AGE_MS + 1 }),
    receivePacket(created.state, encodePacket(sos), 'B', a),
  ]) {
    expect(result.actions).toEqual([{ type: 'LOG', message: expect.any(String) }]);
  }
});

test('o último salto permite entrega local, mas não permite repasse ou reenvio', () => {
  const text = encodePacket({ ...sos, ttl: 1 });
  const last = receivePacket(initial, text, 'A', b);
  expect(last.actions.map(action => action.type)).toEqual(['NOTIFY_NEARBY_SOS']);
  expect(last.state.outbox[0].ttl).toBe(0);
  expect(uploadFailed(last.state, sos.id, b).actions).toEqual([]);
  expect(peerConnected(last.state, 'C', b).actions).toEqual([]);
  expect(receivePacket(initial, text, 'B', c).actions.map(x => x.type)).toContain('UPLOAD');
  const ackLast = receivePacket(initial, encodePacket({ ...ack, ttl: 1 }), 'C', b);
  expect(ackLast.actions).toEqual([]);
  expect(ackLast.state.ackStatus[sos.id]).toBe('RECEBIDO');
});

test('ACK adiantado impede o reenvio de SOS e nunca regride', () => {
  const rescued = statusChanged(initial, sos.id, 'RESGATADO', c);
  const late = receivePacket(rescued.state, encodePacket(ack), 'B', c);
  expect(late.state.ackStatus[sos.id]).toBe('RESGATADO');
  expect(late.actions).toEqual([]);
  const received = receivePacket(late.state, encodePacket(sos), 'A', c);
  expect(received.actions.map(x => x.type)).toEqual(['NOTIFY_NEARBY_SOS']);
  expect(received.state.outbox).toEqual(rescued.state.outbox);
  expect(uploadSucceeded(received.state, sos.id, c).actions).toEqual([]);
});

test('reconexão espaça a fila por peer e expiração limpa os índices', () => {
  const first = createSos(initial, input, a);
  const other = createSos(first.state, { ...input, id: '46d826e0-ad06-4922-9ca4-fd3a9b3b67c7' }, a);
  const sent = uploadSucceeded(other.state, sos.id, { ...a, now: ack.t });
  expect(peerConnected(sent.state, 'novo', a).actions).toEqual([
    { type: 'SEND', packet: other.packet, toPeer: 'novo', delayMs: 0 },
    { type: 'SEND', packet: ack, toPeer: 'novo', delayMs: 50 },
  ]);
  const later = { ...a, now: ack.t + PACKET_MAX_AGE_MS + 1 };
  expect(peerConnected(sent.state, 'novo', later).actions).toEqual([]);
  expect(pruneExpired(sent.state, later)).toEqual(initial);
});

function transmit(sender: RouterResult, from: NodeContext, receiver: RouterResult, to: NodeContext) {
  const send = sender.actions.find(x => x.type === 'SEND' && x.exceptPeer !== to.nodeId);
  if (!send || send.type !== 'SEND') throw new Error('Envio ausente');
  expect(send.toPeer).toBe('ALL');
  return receivePacket(receiver.state, encodePacket(send.packet), from.nodeId, to);
}

test('A → B → C faz upload via malha e devolve RECEBIDO e DESPACHADO até A', () => {
  const empty = { state: initial, actions: [] };
  const victim = createSos(initial, input, a);
  expect(victim.packet.sev).toBe(3);
  expect(victim.actions).toEqual([{ type: 'SEND', packet: sos, toPeer: 'ALL', delayMs: 0 }]);
  const relay = transmit(victim, a, empty, b);
  expect(relay.actions).toContainEqual({
    type: 'SEND', packet: expect.objectContaining({ ttl: 9 }), toPeer: 'ALL',
    exceptPeer: a.nodeId, delayMs: 600,
  });
  const gateway = transmit(relay, b, empty, c);
  const upload = gateway.actions.find(action => action.type === 'UPLOAD');
  expect(upload?.via).toBe('MESH');
  expect(upload?.packet.sev).toBe(victim.packet.sev);
  expect(upload?.packet.hops.map(h => h.node)).toEqual([a.nodeId, b.nodeId, c.nodeId]);
  expect(upload?.packet.ttl).toBe(8);
  const received = uploadSucceeded(gateway.state, sos.id, c);
  expect(received.actions).toEqual([{ type: 'SEND', packet: ack, toPeer: 'ALL', delayMs: 0 }]);
  const relayed = transmit(received, c, relay, b);
  const notified = transmit(relayed, b, victim, a);
  expect(notified.state.outbox).toEqual([{ ...ack, ttl: 8 }]);
  const dispatched = statusChanged(received.state, sos.id, 'DESPACHADO', c);
  const result = transmit(transmit(dispatched, c, relayed, b), b, notified, a);
  expect(result.actions).toContainEqual({ type: 'NOTIFY_ACK', alertId: sos.id, status: 'DESPACHADO' });
  expect(result.state.outbox).toEqual([expect.objectContaining({ status: 'DESPACHADO' })]);
});
