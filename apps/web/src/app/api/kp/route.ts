import { createClient } from "@supabase/supabase-js";
import { gScaleFromKp, KP_READINESS_THRESHOLD, type KpResponse } from "@/core";
import { parseNoaaKp } from "@/lib/kp";

const NOAA_URL = "https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json";
let lastGood: { kp: number; observedAt: string } | null = null;

function response(kp: number | null, observedAt: string | null, source: KpResponse["source"]): KpResponse {
  return {
    kp,
    gScale: gScaleFromKp(kp),
    observedAt,
    source,
    readiness: kp !== null && kp >= KP_READINESS_THRESHOLD,
  };
}

async function readOverride(): Promise<number | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;

  const { data, error } = await createClient(url, key)
    .from("system_state")
    .select("kp_override")
    .eq("id", 1)
    .maybeSingle<{ kp_override: number | string | null }>();

  if (error || data?.kp_override == null) return null;
  const value = Number(data.kp_override);
  return Number.isFinite(value) && value >= 0 && value <= 9 ? value : null;
}

export async function GET() {
  const override = await readOverride();
  if (override !== null) return Response.json(response(override, new Date().toISOString(), "OVERRIDE"));

  try {
    const noaa = await fetch(
      NOAA_URL,
      { next: { revalidate: 300 } } as RequestInit & { next: { revalidate: number } },
    );
    if (!noaa.ok) throw new Error(`NOAA respondeu ${noaa.status}`);
    const parsed = parseNoaaKp(await noaa.json());
    if (!parsed) throw new Error("Resposta NOAA inválida");
    lastGood = parsed;
    return Response.json(response(parsed.kp, parsed.observedAt, "NOAA"));
  } catch {
    return Response.json(
      lastGood
        ? response(lastGood.kp, lastGood.observedAt, "FALLBACK")
        : response(null, null, "FALLBACK"),
    );
  }
}
