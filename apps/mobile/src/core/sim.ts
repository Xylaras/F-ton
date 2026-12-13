// GERADO por scripts/sync-core.mjs — NÃO EDITE. Fonte: packages/mesh-core/src
import { mulberry32 } from './rng';
import { DEFAULT_TTL } from './types';

type Position = { lat: number; lon: number };

export interface SimParams {
  seed: number;
  center: Position;
  areaMeters: number;
  population: number;
  adoption: number;
  radiusMeters: number;
  gateways: number;
  walkSpeedMps: number;
  durationSec: number;
  stepSec: number;
}

export interface SimNode extends Position {
  id: string;
  hasPacket: boolean;
  isGateway: boolean;
  isVictim: boolean;
}

export interface SimFrame { t: number; nodes: SimNode[] }
export interface SimResult {
  frames: SimFrame[];
  deliveredAtSec: number | null;
  hopCount: number | null;
  path: Position[] | null;
}

export const DEFAULT_SIM: SimParams = {
  seed: 42, center: { lat: -23.5505, lon: -46.6333 }, areaMeters: 800, population: 400,
  adoption: 0.1, radiusMeters: 25, gateways: 3, walkSpeedMps: 1.2, durationSec: 1800, stepSec: 5,
};

interface Agent {
  id: string;
  x: number;
  y: number;
  heading: number;
  turn?: () => number;
  path: Position[] | null;
}

function validate(p: SimParams) {
  const { stepSec, areaMeters, durationSec, population, gateways, adoption, radiusMeters, walkSpeedMps } = p;
  if (![stepSec, areaMeters, durationSec, adoption, radiusMeters, walkSpeedMps, p.seed,
    p.center.lat, p.center.lon].every(Number.isFinite)
    || stepSec <= 0 || areaMeters <= 0 || durationSec < 0 || radiusMeters < 0 || walkSpeedMps < 0
    || !Number.isSafeInteger(population) || population < 0 || !Number.isSafeInteger(gateways) || gateways < 0
    || adoption < 0 || adoption > 1 || Math.abs(p.center.lat) >= 90 || Math.abs(p.center.lon) > 180) {
    throw new RangeError('Parâmetros de simulação inválidos');
  }
}

// Reduz deslocamentos longos a um ciclo de ida e volta antes de refletir.
function wrap(value: number, half: number): number {
  const remainder = value % (4 * half);
  return Math.abs(remainder) <= 2 * half ? remainder : remainder - Math.sign(remainder) * 4 * half;
}

function walk(node: Agent, distance: number, half: number) {
  if (!node.turn) return;
  // Caminhada com direção persistente e reflexão nas bordas do quadrado.
  node.heading += (node.turn() - 0.5) * Math.PI / 3;
  node.x = wrap(node.x + distance * Math.cos(node.heading), half);
  node.y = wrap(node.y + distance * Math.sin(node.heading), half);
  if (Math.abs(node.x) > half) {
    node.heading = Math.PI - node.heading;
    node.x = Math.sign(node.x) * 2 * half - node.x;
  }
  if (Math.abs(node.y) > half) {
    node.heading = -node.heading;
    node.y = Math.sign(node.y) * 2 * half - node.y;
  }
}

function simulate(p: SimParams, record: boolean): SimResult {
  validate(p);
  const half = p.areaMeters / 2;
  const metersPerDegree = Math.PI * 6371000 / 180;
  const lonScale = metersPerDegree * Math.cos(p.center.lat * Math.PI / 180);
  const position = ({ x, y }: Agent): Position => ({
    lat: p.center.lat + y / metersPerDegree, lon: p.center.lon + x / lonScale,
  });
  const victim: Agent = { id: 'victim', x: 0, y: 0, heading: 0, path: [{ ...p.center }] };
  const nodes = [victim];
  // Distribui gateways ao longo do perímetro, começando no meio da borda norte.
  for (let i = 0; i < p.gateways; i++) {
    const side = (0.5 + 4 * i / p.gateways) % 4;
    const offset = (side % 1) * p.areaMeters - half;
    const [x, y] = [[offset, half], [half, -offset], [-offset, -half], [-half, offset]][Math.floor(side)];
    nodes.push({ id: 'gateway-' + i, x, y, heading: 0, path: null });
  }
  const random = mulberry32(p.seed);
  for (let i = 0; i < Math.round(p.population * p.adoption); i++) {
    nodes.push({
      id: 'node-' + i, x: random() * p.areaMeters - half, y: random() * p.areaMeters - half,
      heading: random() * 2 * Math.PI, turn: mulberry32(random() * 4294967296), path: null,
    });
  }

  const frames: SimFrame[] = [];
  const senders = [victim];
  const range2 = p.radiusMeters ** 2;
  const distance = p.walkSpeedMps * p.stepSec;
  for (let step = 0; step <= Math.floor(p.durationSec / p.stepSec); step++) {
    const t = step * p.stepSec;
    if (step > 0) {
      for (const node of nodes) walk(node, distance, half);
    }
    // Um salto por passo. Quem acabou de receber só transmite no passo seguinte.
    const count = senders.length;
    let delivered: Position[] | null = null;
    for (const target of nodes) {
      if (target.path) continue;
      for (let i = 0; i < count; i++) {
        const sender = senders[i];
        if ((target.x - sender.x) ** 2 + (target.y - sender.y) ** 2 > range2) continue;
        target.path = [...sender.path!, position(target)];
        if (!target.turn) delivered = target.path;
        if (target.path.length <= DEFAULT_TTL) senders.push(target);
        break;
      }
      if (delivered) break;
    }
    if (record) {
      frames.push({ t, nodes: nodes.map(node => ({
        ...position(node), id: node.id, hasPacket: node.path !== null,
        isVictim: node === victim, isGateway: node !== victim && !node.turn,
      })) });
    }
    if (delivered) return { frames, deliveredAtSec: t, hopCount: delivered.length - 1, path: delivered };
  }
  return { frames, deliveredAtSec: null, hopCount: null, path: null };
}

export function runSimulation(p: SimParams): SimResult {
  return simulate(p, true);
}

export function sweepAdoption(base: SimParams, adoptions: number[], runs: number) {
  if (!Number.isSafeInteger(runs) || runs <= 0) throw new RangeError('Informe o número de rodadas');
  return adoptions.map(adoption => {
    const times: number[] = [];
    for (let i = 0; i < runs; i++) {
      const { deliveredAtSec } = simulate({ ...base, adoption, seed: base.seed + i }, false);
      if (deliveredAtSec !== null) times.push(deliveredAtSec);
    }
    times.sort((a, b) => a - b);
    const mid = Math.floor(times.length / 2);
    const medianSec = !times.length ? null : times.length % 2 ? times[mid] : (times[mid - 1] + times[mid]) / 2;
    return { adoption, deliveredRate: times.length / runs, medianSec };
  });
}
