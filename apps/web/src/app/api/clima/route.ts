import { connection } from "next/server";
import {
  LOCAL,
  parseInmet,
  parseNoaaScales,
  parseOpenMeteo,
  type ClimaResponse,
  type FonteStatus,
} from "@/lib/clima";

const OPEN_METEO_URL =
  "https://api.open-meteo.com/v1/forecast" +
  `?latitude=${LOCAL.lat}&longitude=${LOCAL.lon}` +
  "&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m" +
  "&timezone=America%2FSao_Paulo";
const NOAA_SCALES_URL = "https://services.swpc.noaa.gov/products/noaa-scales.json";
const INMET_URL = "https://apiprevmet3.inmet.gov.br/avisos/ativos";

type Fetched<T> = { value: T | null; status: FonteStatus };

// Último valor bom de cada fonte, em memória (mesma estratégia do /api/kp).
const lastGood: { tempo?: ClimaResponse["tempo"]; espaco?: ClimaResponse["espaco"]; avisos?: ClimaResponse["avisos"] } = {};

async function load<T>(
  url: string,
  revalidate: number,
  parse: (json: unknown) => T | null,
  key: keyof typeof lastGood,
): Promise<Fetched<T>> {
  try {
    const res = await fetch(url, {
      next: { revalidate },
      signal: AbortSignal.timeout(10_000),
    } as RequestInit & { next: { revalidate: number } });
    if (!res.ok) throw new Error(`${url} respondeu ${res.status}`);
    const value = parse(await res.json());
    if (value === null) throw new Error(`${url}: formato inesperado`);
    (lastGood as Record<string, unknown>)[key] = value;
    return { value, status: "OK" };
  } catch {
    const cached = lastGood[key] as T | undefined;
    return cached ? { value: cached, status: "CACHE" } : { value: null, status: "INDISPONIVEL" };
  }
}

export async function GET() {
  await connection(); // rota dinâmica: cada fonte tem o próprio cache (revalidate), não a resposta inteira
  const [tempo, espaco, avisos] = await Promise.all([
    load(OPEN_METEO_URL, 600, parseOpenMeteo, "tempo"),
    load(NOAA_SCALES_URL, 300, parseNoaaScales, "espaco"),
    load(INMET_URL, 300, (json) => parseInmet(json), "avisos"),
  ]);

  const body: ClimaResponse = {
    local: { nome: LOCAL.nome, uf: LOCAL.uf },
    tempo: tempo.value,
    espaco: espaco.value,
    avisos: avisos.value,
    fontes: { tempo: tempo.status, espaco: espaco.status, avisos: avisos.status },
  };
  return Response.json(body);
}
