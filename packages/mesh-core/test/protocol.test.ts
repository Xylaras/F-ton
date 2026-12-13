import { expect, test } from 'vitest';
import { decodePacket, encodeEndpointName, encodePacket, parseEndpointName } from '../src/codec';
import { isAllowedPeer, shouldInitiateConnection } from '../src/topology';
import { ack, sos } from './fixtures';

test('SOS e ACK usam JSON e preservam todos os campos', () => {
  for (const packet of [sos, ack]) {
    expect(encodePacket(packet)).toBe(JSON.stringify(packet));
    expect(decodePacket(encodePacket(packet))).toEqual(packet);
  }
});

test('rejeita JSON inválido e pacotes fora do contrato', () => {
  expect(decodePacket('{')).toBeNull();
  for (const p of [
    null, {}, { ...sos, v: 2 }, { ...sos, hops: [] }, { ...sos, lat: 95 },
    { ...sos, origin: 'bbbbbbbb' }, { ...sos, t0: -1 }, { ...sos, ttl: 1.2 },
    { ...ack, id: 'outro' }, { ...ack, status: 'PENDENTE' },
  ]) expect(decodePacket(JSON.stringify(p))).toBeNull();
});

test('o nome Nearby exige prefixo, papel e oito dígitos hexadecimais', () => {
  const info = { role: 'B', nodeId: '3fa91c07' } as const;
  expect(encodeEndpointName(info)).toBe('APG|B|3fa91c07');
  expect(parseEndpointName(encodeEndpointName(info))).toEqual(info);
  for (const name of ['APG|X|123', 'FOO|A|aaaaaaaa', 'APG|D|aaaaaaaa', 'APG|A|aaaaaaaa|']) {
    expect(parseEndpointName(name)).toBeNull();
  }
});

test('matriz da demo e iniciativa única por par', () => {
  const roles = ['A', 'B', 'C', 'X'] as const;
  const allowed = { A: 'BX', B: 'ACX', C: 'BX', X: 'ABCX' };
  for (const me of roles) {
    for (const peer of roles) {
      expect(isAllowedPeer(me, peer, true)).toBe(allowed[me].includes(peer));
      expect(isAllowedPeer(me, peer, false)).toBe(true);
    }
  }
  expect(shouldInitiateConnection('aaaaaaaa', 'bbbbbbbb')).toBe(true);
  expect(shouldInitiateConnection('bbbbbbbb', 'aaaaaaaa')).toBe(false);
  expect(shouldInitiateConnection('aaaaaaaa', 'aaaaaaaa')).toBe(false);
});
