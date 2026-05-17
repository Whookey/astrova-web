export const publicSupabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";

export const publicSupabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

export const publicSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? "http://localhost:3000";

export const publicAppDownloadUrl =
  process.env.NEXT_PUBLIC_APP_DOWNLOAD_URL?.trim() ?? "";

export const publicDefaultLocale =
  (process.env.NEXT_PUBLIC_DEFAULT_LOCALE?.trim().toLowerCase() as "tr" | "en" | "") || "tr";

export const publicGaMeasurementId =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";

export const publicClarityProjectId =
  process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID?.trim() ?? "";

export const publicGoogleSiteVerification =
  process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim() ?? "";

export const publicBingSiteVerification =
  process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim() ?? "";

export const publicEnableAds =
  process.env.NEXT_PUBLIC_ENABLE_ADS?.trim().toLowerCase() === "true";

export const publicAdsenseClientId =
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim() ?? "";

export const publicAdsTxt =
  process.env.NEXT_PUBLIC_ADS_TXT?.trim() ?? "";

export const publicEnableAffiliate =
  process.env.NEXT_PUBLIC_ENABLE_AFFILIATE?.trim().toLowerCase() === "true";

export const publicAffiliateLinks = [
  process.env.NEXT_PUBLIC_AFFILIATE_LINK_1?.trim() ?? "",
  process.env.NEXT_PUBLIC_AFFILIATE_LINK_2?.trim() ?? "",
].filter((item) => item.length > 0);

export const newsletterWebhookUrl =
  process.env.NEWSLETTER_WEBHOOK_URL?.trim() ?? "";

export const newsletterApiKey =
  process.env.NEWSLETTER_API_KEY?.trim() ?? "";

export const sentryDsn =
  process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() ?? "";

export const publicEnvAvailable =
  publicSupabaseUrl.length > 0 && publicSupabaseAnonKey.length > 0;

export const supabaseServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

export const cronSecret =
  process.env.CRON_SECRET?.trim() ?? "";

export const openaiApiKey =
  process.env.OPENAI_API_KEY?.trim() ?? "";

export function getFunctionUrl(functionName: string) {
  if (!publicSupabaseUrl) {
    return "";
  }

  return `${publicSupabaseUrl}/functions/v1/${functionName}`;
}
