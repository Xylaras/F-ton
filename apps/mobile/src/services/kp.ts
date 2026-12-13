import { API_BASE_URL, hasApi } from '../config';
import type { KpResponse } from '../core';

export async function fetchKp(): Promise<KpResponse | null> {
  if (!hasApi) return null;
  try {
    const res = await fetch(`${API_BASE_URL}/api/kp`);
    if (!res.ok) return null;
    const body = (await res.json()) as Partial<KpResponse>;
    if (typeof body.readiness !== 'boolean' || typeof body.gScale !== 'number') return null;
    return body as KpResponse;
  } catch {
    return null;
  }
}
