import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type ParsedKp = { kp: number; observedAt: string };

let browserClient: SupabaseClient | null | undefined;

export function parseNoaaKp(payload: unknown): ParsedKp | null {
  if (!Array.isArray(payload) || payload.length === 0) return null;

  const last = payload.at(-1);
  if (!last || typeof last !== "object") return null;

  const record = last as Record<string, unknown>;
  const kp = typeof record.Kp === "number" ? record.Kp : Number(record.Kp);
  if (!Number.isFinite(kp) || kp < 0 || kp > 9 || typeof record.time_tag !== "string") return null;

  const observedAt = new Date(`${record.time_tag}Z`);
  if (Number.isNaN(observedAt.getTime())) return null;

  return { kp, observedAt: observedAt.toISOString() };
}

export function getPublicSupabaseClient(): SupabaseClient | null {
  if (browserClient !== undefined) return browserClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  browserClient = url && key ? createClient(url, key) : null;
  return browserClient;
}
