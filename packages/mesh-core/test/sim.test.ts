import { expect, test } from 'vitest';
import { DEFAULT_SIM, DEFAULT_TTL, runSimulation, sweepAdoption } from '../src';

test('a mesma seed reproduz trajetórias e respeita os limites mesmo com passos longos', () => {
  const p = { ...DEFAULT_SIM, durationSec: 30, walkSpeedMps: 1000, radiusMeters: 0 };
  const result = runSimulation(p);
  expect(result).toEqual(runSimulation(p));
  expect(result.frames).toHaveLength(7);
  for (const { nodes } of result.frames) {
    expect(nodes).toHaveLength(44);
    expect(nodes.filter(n => n.isGateway)).toHaveLength(3);
    expect(nodes.find(n => n.isVictim)).toMatchObject({ ...p.center, hasPacket: true });
    for (const node of nodes) {
      expect(Math.abs(node.lat - p.center.lat)).toBeLessThan(0.0036);
      expect(Math.abs(node.lon - p.center.lon)).toBeLessThan(0.004);
    }
  }
});

test('sem adotantes só há entrega se o gateway estiver no alcance da vítima', () => {
  const base = { ...DEFAULT_SIM, adoption: 0, gateways: 1 };
  const missed = runSimulation(base);
  expect(missed.deliveredAtSec).toBeNull();
  expect(missed.path).toBeNull();
  expect(missed.hopCount).toBeNull();
  expect(sweepAdoption(base, [0], 2)).toEqual([{ adoption: 0, deliveredRate: 0, medianSec: null }]);
  const direct = runSimulation({ ...base, radiusMeters: 400 });
  expect(direct.deliveredAtSec).toBe(0);
  expect(direct.hopCount).toBe(1);
  expect(direct.frames).toHaveLength(1);
  expect(direct.frames[0].nodes.find(n => n.isGateway)?.hasPacket).toBe(true);
});

test('na seed padrão, adoção de 100% entrega mais cedo que 5%', () => {
  const low = runSimulation({ ...DEFAULT_SIM, adoption: 0.05 });
  const high = runSimulation({ ...DEFAULT_SIM, adoption: 1 });
  expect(high.deliveredAtSec).toBeLessThan(low.deliveredAtSec!);
  expect(high.frames.at(-1)?.t).toBe(high.deliveredAtSec);
  expect(high.hopCount).toBeLessThanOrEqual(DEFAULT_TTL);
  expect(high.path).toHaveLength(high.hopCount! + 1);
  expect(high.path?.[0]).toEqual(DEFAULT_SIM.center);
});

test('varredura calcula taxa e mediana das entregas com seeds consecutivas', () => {
  const times = [42, 43, 44, 45].map(seed =>
    runSimulation({ ...DEFAULT_SIM, seed }).deliveredAtSec,
  ).filter(t => t !== null).sort((a, b) => a - b);
  const mid = Math.floor(times.length / 2);
  const median = times.length % 2 ? times[mid] : (times[mid - 1] + times[mid]) / 2;
  expect(sweepAdoption(DEFAULT_SIM, [0.1], 4)).toEqual([
    { adoption: 0.1, deliveredRate: times.length / 4, medianSec: median },
  ]);
  expect(() => runSimulation({ ...DEFAULT_SIM, stepSec: 0 })).toThrow(RangeError);
  expect(() => sweepAdoption(DEFAULT_SIM, [1], 0)).toThrow(RangeError);
});
