/**
 * Condições do mundo real para o painel: tempo local (Open-Meteo), avisos meteorológicos
 * oficiais do Brasil (INMET) e escalas de clima espacial R/S/G (NOAA SWPC).
 * Só funções puras aqui; a busca HTTP fica em `app/api/clima/route.ts`.
 */

/** Região que o painel acompanha (centro da demonstração: São Paulo, Av. Paulista). */
export const LOCAL = {
  nome: "São Paulo",
  uf: "SP",
  ibge: "3550308",
  lat: -23.5505,
  lon: -46.6333,
} as const;

export type FonteStatus = "OK" | "CACHE" | "INDISPONIVEL";
export type NivelAviso = 1 | 2 | 3; // 1 Perigo Potencial (amarelo), 2 Perigo (laranja), 3 Grande Perigo (vermelho)

export interface TempoLocal {
  temperatura: number;
  umidade: number;
  chuvaMm: number;
  ventoKmh: number;
  rajadaKmh: number;
  codigo: number;
  descricao: string;
  observedAt: string;
}

export interface ClimaEspacial {
  r: number; // apagão de rádio (raios X)
  s: number; // tempestade de radiação solar
  g: number; // tempestade geomagnética
  observedAt: string | null;
}

export interface AvisoInmet {
  id: number;
  tipo: string;
  severidade: string;
  nivel: NivelAviso;
  cor: string;
  inicio: string; // "AAAA-MM-DD HH:MM", horário de Brasília
  fim: string;
  estados: string[];
  riscos: string;
  instrucoes: string;
  afetaLocal: boolean;
  futuro: boolean;
  /** Área do aviso: lista de anéis de pontos [lat, lon] (já invertidos do GeoJSON). */
  area: Array<Array<[number, number]>> | null;
}

export interface ClimaResponse {
  local: { nome: string; uf: string };
  tempo: TempoLocal | null;
  espaco: ClimaEspacial | null;
  avisos: AvisoInmet[] | null;
  fontes: { tempo: FonteStatus; espaco: FonteStatus; avisos: FonteStatus };
}

const WMO: Array<[number[], string]> = [
  [[0], "céu limpo"],
  [[1], "predominantemente limpo"],
  [[2], "parcialmente nublado"],
  [[3], "nublado"],
  [[45, 48], "neblina"],
  [[51, 53, 55], "garoa"],
  [[56, 57], "garoa congelante"],
  [[61], "chuva fraca"],
  [[63], "chuva moderada"],
  [[65], "chuva forte"],
  [[66, 67], "chuva congelante"],
  [[71, 73, 75, 77, 85, 86], "neve"],
  [[80], "pancadas de chuva"],
  [[81], "pancadas moderadas"],
  [[82], "pancadas violentas"],
  [[95], "trovoada"],
  [[96, 99], "trovoada com granizo"],
];

export function descricaoTempo(codigo: number): string {
  return WMO.find(([codes]) => codes.includes(codigo))?.[1] ?? "condição desconhecida";
}

function num(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Campo de texto do INMET que pode vir como string ou lista de strings (ex.: `riscos`). */
function texto(value: unknown): string {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === "string").join(" ");
  return str(value);
}

/** Open-Meteo `/v1/forecast?current=...` → tempo atual. */
export function parseOpenMeteo(payload: unknown): TempoLocal | null {
  if (!payload || typeof payload !== "object") return null;
  const current = (payload as { current?: Record<string, unknown> }).current;
  if (!current) return null;

  const temperatura = num(current.temperature_2m);
  const codigo = num(current.weather_code);
  if (temperatura === null || codigo === null) return null;

  return {
    temperatura,
    umidade: num(current.relative_humidity_2m) ?? 0,
    chuvaMm: num(current.precipitation) ?? 0,
    ventoKmh: num(current.wind_speed_10m) ?? 0,
    rajadaKmh: num(current.wind_gusts_10m) ?? 0,
    codigo,
    descricao: descricaoTempo(codigo),
    observedAt: str(current.time),
  };
}

/** NOAA `noaa-scales.json` → escalas atuais (chave "0"). */
export function parseNoaaScales(payload: unknown): ClimaEspacial | null {
  if (!payload || typeof payload !== "object") return null;
  const now = (payload as Record<string, unknown>)["0"] as Record<string, unknown> | undefined;
  if (!now) return null;

  const scale = (key: "R" | "S" | "G") => num((now[key] as { Scale?: unknown } | undefined)?.Scale);
  const r = scale("R");
  const s = scale("S");
  const g = scale("G");
  if (r === null || s === null || g === null) return null;

  const date = str(now.DateStamp);
  const time = str(now.TimeStamp);
  const observed = date && time ? new Date(`${date}T${time}Z`) : null;

  return { r, s, g, observedAt: observed && !Number.isNaN(observed.getTime()) ? observed.toISOString() : null };
}

/** `poligono` do INMET (GeoJSON Polygon/MultiPolygon em texto) → anéis [lat, lon], só o contorno externo. */
export function parseArea(value: unknown): Array<Array<[number, number]>> | null {
  let geo: unknown = value;
  if (typeof value === "string") {
    try {
      geo = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!geo || typeof geo !== "object") return null;
  const { type, coordinates } = geo as { type?: unknown; coordinates?: unknown };
  if (!Array.isArray(coordinates)) return null;

  const polygons: unknown[] = type === "Polygon" ? [coordinates] : type === "MultiPolygon" ? coordinates : [];
  const ring = (raw: unknown): Array<[number, number]> =>
    Array.isArray(raw)
      ? raw.flatMap((pt): Array<[number, number]> => {
          if (!Array.isArray(pt)) return [];
          const lon = num(pt[0]);
          const lat = num(pt[1]);
          return lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
            ? [[Math.round(lat * 1e4) / 1e4, Math.round(lon * 1e4) / 1e4]]
            : [];
        })
      : [];
  const rings = polygons
    .map((poly) => (Array.isArray(poly) ? ring(poly[0]) : []))
    .filter((r) => r.length >= 3);
  return rings.length ? rings : null;
}

function nivelDe(severidade: string): NivelAviso {
  const s = severidade.toLowerCase();
  if (s.includes("grande perigo")) return 3;
  if (s.includes("potencial")) return 1;
  return 2;
}

/** INMET `avisos/ativos` (`{ hoje: [], futuro: [] }`) → avisos enxutos, os da região primeiro. */
export function parseInmet(payload: unknown, ibge: string = LOCAL.ibge): AvisoInmet[] | null {
  if (!payload || typeof payload !== "object") return null;
  const { hoje, futuro } = payload as { hoje?: unknown; futuro?: unknown };
  if (!Array.isArray(hoje)) return null;

  const read = (raw: unknown, isFuturo: boolean): AvisoInmet | null => {
    if (!raw || typeof raw !== "object") return null;
    const a = raw as Record<string, unknown>;
    const id = num(a.id);
    if (id === null || a.encerrado === true) return null;
    const severidade = str(a.severidade);
    return {
      id,
      tipo: str(a.descricao) || "Aviso",
      severidade,
      nivel: nivelDe(severidade),
      cor: /^#[0-9a-f]{6}$/i.test(str(a.aviso_cor)) ? str(a.aviso_cor) : "#facc15",
      inicio: str(a.inicio),
      fim: str(a.fim),
      estados: str(a.estados).split(",").map((e) => e.trim()).filter(Boolean),
      riscos: texto(a.riscos),
      instrucoes: texto(a.instrucoes),
      afetaLocal: str(a.geocodes).split(",").includes(ibge),
      futuro: isFuturo,
      area: parseArea(a.poligono),
    };
  };

  // O INMET repete em `futuro` avisos que já estão em `hoje` (mesmo id): mantém só a primeira ocorrência.
  const vistos = new Set<number>();
  const avisos = [
    ...hoje.map((a) => read(a, false)),
    ...(Array.isArray(futuro) ? futuro.map((a) => read(a, true)) : []),
  ].filter((a): a is AvisoInmet => {
    if (a === null || vistos.has(a.id)) return false;
    vistos.add(a.id);
    return true;
  });

  return avisos.sort(
    (a, b) =>
      Number(b.afetaLocal) - Number(a.afetaLocal) ||
      Number(a.futuro) - Number(b.futuro) ||
      b.nivel - a.nivel,
  );
}
