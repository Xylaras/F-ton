// Em scripts/, use npm run seed -- --dry-run para conferir antes de inserir.
// Para inserir, configure SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY em scripts/.env
// e rode npm run seed (três novos alertas a cada execução).
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const now = Date.now();
function alert(type, ageMs, route) {
  const hops = route.map(([node, lat, lon], i) => ({
    node, name: `Demo ${type} ${i + 1}`, lat, lon,
    t: now - ageMs + Math.round(i * ageMs / route.length),
  }));
  const first = hops[0];
  return {
    id: randomUUID(), type, lat: first.lat, lon: first.lon, acc_m: 12,
    loc_src: 'GNSS', t0: new Date(first.t).toISOString(),
    via: hops.length === 1 ? 'DIRETO' : 'MESH',
    origin_node: first.node, gateway_node: hops.at(-1).node, hops,
  };
}

const rows = [
  alert('TRAUMA', 32000, [
    ['a1000001', -23.5614, -46.6559],
    ['b1000001', -23.5616, -46.6556],
    ['c1000001', -23.5618, -46.6553],
  ]),
  alert('CLINICO', 17000, [
    ['a2000002', -23.5581, -46.6602],
    ['c2000002', -23.5583, -46.6599],
  ]),
  alert('PRESO', 1300, [['a3000003', -23.5662, -46.6495]]),
];

if (process.argv.includes('--dry-run')) {
  console.log(JSON.stringify(rows, null, 2));
} else {
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = process.env;
  if (!url || !key?.startsWith('sb_publishable_')) {
    throw new Error('Defina SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY (chave publicável).');
  }
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { error } = await db.from('alerts').insert(rows);
  if (error) throw new Error(`Erro ao inserir alertas (${error.code}): ${error.message}`);
  console.log('Três alertas de demonstração inseridos.');
}
