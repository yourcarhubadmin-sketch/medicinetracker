/**
 * Marks the cloud web build (Vercel serverless API + Supabase Postgres).
 * Enabled by setting VITE_DATA_BACKEND=cloud at build time; without it the
 * app runs fully offline (IndexedDB / SQLite) as before (§2).
 */
export function isCloudConfigured(): boolean {
  const env = import.meta.env as Record<string, string | undefined>;
  return env.VITE_DATA_BACKEND === "cloud";
}
