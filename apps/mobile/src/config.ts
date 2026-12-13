// Variáveis públicas do app (embutidas no bundle). Nunca coloque segredos aqui.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '');

export const hasSupabase = SUPABASE_URL !== '' && SUPABASE_PUBLISHABLE_KEY !== '';
export const hasApi = API_BASE_URL !== '';
