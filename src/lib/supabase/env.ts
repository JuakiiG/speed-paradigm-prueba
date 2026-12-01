// Reads the public Supabase settings. The names are the ones in .env.example; the values are never logged or shown.
// Read here at request time, not at import time, so `next build` runs without real values.
export type SupabaseSettings = { url: string; publishableKey: string };

export function readSupabaseSettings(): SupabaseSettings {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en el entorno del servidor",
    );
  }
  return { url, publishableKey };
}
