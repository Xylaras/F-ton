import type { AlertRow, EmergencyType, Hop, Severity } from "@/core/types";

/**
 * Alertas falsos SÓ no navegador (abrir o painel com ?demo=1).
 * Não grava nada no Supabase; serve para testar o mapa antes do seed-demo da trilha B.
 */
function make(
  id: string,
  type: EmergencyType,
  minutesAgo: number,
  hops: Array<[name: string, lat: number | null, lon: number | null, dtSec: number]>,
  accM: number | null,
  status: AlertRow["status"] = "PENDENTE",
  severity: Severity = 2,
): AlertRow {
  const t0 = Date.now() - minutesAgo * 60_000;
  let t = t0;
  const hopRows: Hop[] = hops.map(([name, lat, lon, dt], i) => {
    t += dt * 1000;
    return { node: `d${String(i).padStart(7, "0")}`, name, t, lat, lon };
  });
  const victim = hopRows[0];
  const last = hopRows[hopRows.length - 1];
  return {
    id,
    type,
    severity,
    lat: victim.lat,
    lon: victim.lon,
    acc_m: accM,
    loc_src: victim.lat === null ? "NONE" : "GNSS",
    t0: new Date(t0).toISOString(),
    received_at: new Date(last.t + 900).toISOString(),
    via: hopRows.length > 1 ? "MESH" : "DIRETO",
    origin_node: victim.node,
    gateway_node: last.node,
    hops: hopRows,
    hop_count: hopRows.length - 1,
    status,
    status_updated_at: status === "PENDENTE" ? null : new Date().toISOString(),
  };
}

export function buildDemoAlerts(): AlertRow[] {
  return [
    make(
      "demo-0001",
      "TRAUMA",
      1,
      [
        ["Celular A", -23.5505, -46.6333, 0],
        ["Celular B", -23.5498, -46.6321, 3.1],
        ["Celular C", null, null, 1.2],
        ["Celular D", -23.5479, -46.6305, 2.4],
      ],
      18,
      "PENDENTE",
      3,
    ),
    make(
      "demo-0002",
      "CLINICO",
      6,
      [
        ["Celular E", -23.5541, -46.6389, 0],
        ["Celular F", -23.5532, -46.6371, 4.0],
      ],
      30,
      "DESPACHADO",
      1,
    ),
    make("demo-0003", "PRESO", 15, [["Celular G", -23.5462, -46.6402, 0]], 8, "RESGATADO"),
  ];
}
