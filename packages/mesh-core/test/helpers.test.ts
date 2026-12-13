import { expect, test } from 'vitest';
import { gScaleFromKp, latencyMs, toAlertInsert } from '../src';
import { sos } from './fixtures';

test('converte para colunas de inserção, com horário ISO e precisão inteira', () => {
  const row = toAlertInsert(sos, sos.origin, 'DIRETO');
  expect(row).toEqual({
    id: sos.id, type: 'TRAUMA', severity: 3, lat: sos.lat, lon: sos.lon, acc_m: 3, loc_src: 'GNSS',
    t0: '2023-11-14T22:13:20.000Z', via: 'DIRETO', origin_node: sos.origin,
    gateway_node: sos.origin, hops: sos.hops,
  });
  expect(toAlertInsert({ ...sos, acc: null }, 'bbbbbbbb', 'MESH').acc_m).toBeNull();
  expect(toAlertInsert({ ...sos, sev: 1 }, 'bbbbbbbb', 'MESH').severity).toBe(1);
  expect(latencyMs({ ...row, received_at: '2023-11-14T19:13:21.123-03:00' })).toBe(1123);
});

test('escala G só alcança 5 a partir de Kp 9', () => {
  expect([null, 0, 4.49, 4.5, 6, 7, 8, 8.9, 9].map(gScaleFromKp))
    .toEqual([0, 0, 0, 1, 2, 3, 4, 4, 5]);
});
