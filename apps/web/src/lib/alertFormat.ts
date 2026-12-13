import type { AlertRow, AlertStatus, EmergencyType, LocationSource, Severity } from "@/core/types";

export const TYPE_LABEL: Record<EmergencyType, string> = {
  TRAUMA: "Trauma",
  CLINICO: "Clínico",
  PRESO: "Preso",
};

/** Cor de cada tipo (hex para o mapa, classes para a interface). */
export const TYPE_COLOR: Record<EmergencyType, { hex: string; text: string; bg: string; border: string }> = {
  TRAUMA: { hex: "#ef4444", text: "text-red-400", bg: "bg-red-500", border: "border-red-500" },
  CLINICO: { hex: "#f59e0b", text: "text-amber-400", bg: "bg-amber-500", border: "border-amber-500" },
  PRESO: { hex: "#8b5cf6", text: "text-violet-400", bg: "bg-violet-500", border: "border-violet-500" },
};

export const STATUS_LABEL: Record<AlertStatus, string> = {
  PENDENTE: "Pendente",
  DESPACHADO: "Despachado",
  RESGATADO: "Resgatado",
};

export const STATUS_BADGE: Record<AlertStatus, string> = {
  PENDENTE: "bg-red-500/15 text-red-300 ring-1 ring-red-500/50",
  DESPACHADO: "bg-blue-500/15 text-blue-200 ring-1 ring-blue-400/40",
  RESGATADO: "bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/30",
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  3: "Risco de morte",
  2: "Grave",
  1: "Leve",
};

export const SEVERITY_BADGE: Record<Severity, string> = {
  3: "bg-red-600 text-white ring-1 ring-red-400",
  2: "bg-orange-500/20 text-orange-300 ring-1 ring-orange-500/60",
  1: "bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/50",
};

/** Gravidade do alerta; linhas antigas (sem a coluna) ou valor inválido contam como 2. */
export function severityOf(a: { severity?: unknown }): Severity {
  const s = a.severity;
  return s === 1 || s === 2 || s === 3 ? s : 2;
}

/** Pendentes de nível 3 vão para o topo; o resto mantém a ordem recebida. */
export function prioritizeAlerts(alerts: AlertRow[]): AlertRow[] {
  const urgent = (a: AlertRow) => a.status === "PENDENTE" && severityOf(a) === 3;
  return [...alerts.filter(urgent), ...alerts.filter((a) => !urgent(a))];
}

const num1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const timeFmt = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** "4,2 s", "3 min 05 s", "1 h 02 min". */
export function formatDuration(ms: number): string {
  const s = Math.max(0, ms) / 1000;
  if (s < 60) return `${num1.format(s)} s`;
  const totalS = Math.round(s);
  if (totalS < 3600) return `${Math.floor(totalS / 60)} min ${String(totalS % 60).padStart(2, "0")} s`;
  const totalMin = Math.floor(totalS / 60);
  return `${Math.floor(totalMin / 60)} h ${String(totalMin % 60).padStart(2, "0")} min`;
}

export function formatTime(iso: string | number): string {
  return timeFmt.format(new Date(iso));
}

export function formatSeconds(ms: number): string {
  return `${num1.format(ms / 1000)} s`;
}

export const LOC_SRC_LABEL: Record<LocationSource, string> = {
  GNSS: "GPS",
  CACHE: "última posição conhecida",
  NONE: "sem localização",
};

/** "lat, lon" com ponto decimal: cola direto na busca do Google Maps. */
export function formatLatLon(lat: number, lon: number): string {
  return `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
}

export function googleMapsUrl(lat: number, lon: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lon.toFixed(6)}`;
}
