export const publicSupabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";

export const publicSupabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

export const publicSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? "http://localhost:3000";

export const publicAppDownloadUrl =
  process.env.NEXT_PUBLIC_APP_DOWNLOAD_URL?.trim() ?? "";

export const publicEnvAvailable =
  publicSupabaseUrl.length > 0 && publicSupabaseAnonKey.length > 0;

export function getFunctionUrl(functionName: string) {
  if (!publicSupabaseUrl) {
    return "";
  }

  return `${publicSupabaseUrl}/functions/v1/${functionName}`;
}
