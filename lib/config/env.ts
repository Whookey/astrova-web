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

// Any one of these is enough to write reports. Holding two is redundancy, not
// configuration: if a card expires or a vendor has an outage, the other answers.
export const anthropicApiKey =
  process.env.ANTHROPIC_API_KEY?.trim() ?? "";

export const googleAiApiKey =
  process.env.GOOGLE_AI_API_KEY?.trim() ?? "";

// Optional: which one to reach for first when several are present.
export const preferredAiProvider = (() => {
  const raw = process.env.AI_PROVIDER?.trim().toLowerCase() ?? "";
  return raw === "anthropic" || raw === "openai" || raw === "google" ? raw : null;
})();

export const resendApiKey =
  process.env.RESEND_API_KEY?.trim() ?? "";

// Must be an address on a domain verified in Resend. The resend.dev sandbox
// sender only delivers to the Resend account owner's own address, so it is
// fine for testing and must be replaced before real sign-ups.
export const resendFromEmail =
  process.env.RESEND_FROM_EMAIL?.trim() || "Astrova <onboarding@resend.dev>";

export const emailVerificationEnabled = resendApiKey.length > 0;

// ---------------------------------------------------------------------------
// Paid natal report
//
// Deliberately provider-agnostic: we never see a card number. The visitor
// leaves for a hosted checkout and comes back, which is the only model
// available to a seller without a registered company — Shopier and Gumroad both
// onboard individuals, Shopify does not. Swapping providers is a URL change.
//
// With no URL set the product is not on sale: the page shows a waiting-list
// card instead of a button that goes nowhere.
// ---------------------------------------------------------------------------

export const natalReportCheckoutUrl =
  process.env.NATAL_REPORT_CHECKOUT_URL?.trim() ?? "";

export const natalReportPrice = process.env.NATAL_REPORT_PRICE?.trim() || "149";

export const natalReportCurrency =
  process.env.NATAL_REPORT_CURRENCY?.trim() || "TRY";

export const natalReportEnabled = natalReportCheckoutUrl.length > 0;

// Where new orders are announced. Without a webhook from the provider this is
// how the seller learns a report is waiting to be written, so it is the one
// piece that must not be forgotten when the checkout goes live.
export const orderNotifyEmail = process.env.ORDER_NOTIFY_EMAIL?.trim() ?? "";

// ---------------------------------------------------------------------------
// Social distribution (server-only)
//
// Each platform is independent: if its credentials are missing, the planner
// simply does not schedule posts for it. Nothing else breaks.
// ---------------------------------------------------------------------------

// Master switch. Even with credentials present, nothing publishes unless this
// is "true" — so staging deploys can never post to the real accounts.
export const socialPublishingEnabled =
  process.env.SOCIAL_PUBLISHING_ENABLED?.trim().toLowerCase() === "true";

// When true the planner writes posts as 'approved' (auto-publish). When false
// they land as 'draft' and a human approves them in /admin/social.
export const socialAutoApprove =
  process.env.SOCIAL_AUTO_APPROVE?.trim().toLowerCase() === "true";

// Community seeding: editorial + persona accounts that keep a brand-new feed
// from looking abandoned. Off unless explicitly enabled, so preview deploys and
// local runs never write posts into the real community.
export const communitySeedingEnabled =
  process.env.COMMUNITY_SEEDING_ENABLED?.trim().toLowerCase() === "true";

// X / Twitter — OAuth 1.0a user context (developer portal → Keys and tokens).
export const xApiKey = process.env.X_API_KEY?.trim() ?? "";
export const xApiSecret = process.env.X_API_SECRET?.trim() ?? "";
export const xAccessToken = process.env.X_ACCESS_TOKEN?.trim() ?? "";
export const xAccessSecret = process.env.X_ACCESS_SECRET?.trim() ?? "";
export const xEnabled = Boolean(xApiKey && xApiSecret && xAccessToken && xAccessSecret);

// Reddit — "script" type app, posting as its own account.
export const redditClientId = process.env.REDDIT_CLIENT_ID?.trim() ?? "";
export const redditClientSecret = process.env.REDDIT_CLIENT_SECRET?.trim() ?? "";
export const redditUsername = process.env.REDDIT_USERNAME?.trim() ?? "";
export const redditPassword = process.env.REDDIT_PASSWORD?.trim() ?? "";
// Comma-separated. Default to the brand's own subreddit: posting into
// communities you don't run is the fastest way to get the account banned.
export const redditSubreddits = (process.env.REDDIT_SUBREDDITS?.trim() ?? "")
  .split(",")
  .map((item) => item.trim().replace(/^r\//, ""))
  .filter(Boolean);
export const redditEnabled = Boolean(
  redditClientId && redditClientSecret && redditUsername && redditPassword && redditSubreddits.length,
);

// Instagram — Graph API content publishing (IG Business account + Page token).
export const instagramUserId = process.env.INSTAGRAM_USER_ID?.trim() ?? "";
export const instagramAccessToken = process.env.INSTAGRAM_ACCESS_TOKEN?.trim() ?? "";
export const instagramEnabled = Boolean(instagramUserId && instagramAccessToken);

// Telegram — bot token + target channel (@channelname or numeric id).
export const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
export const telegramChatId = process.env.TELEGRAM_CHAT_ID?.trim() ?? "";
export const telegramEnabled = Boolean(telegramBotToken && telegramChatId);

// Generic outbound webhook — lets Make/Zapier/Buffer handle any platform we
// don't talk to directly.
export const socialWebhookUrl = process.env.SOCIAL_WEBHOOK_URL?.trim() ?? "";
export const socialWebhookSecret = process.env.SOCIAL_WEBHOOK_SECRET?.trim() ?? "";
export const socialWebhookEnabled = socialWebhookUrl.length > 0;

// Optional video rendering for Instagram Reels (Shotstack). Without it,
// Instagram posts publish as images instead of Reels.
export const shotstackApiKey = process.env.SHOTSTACK_API_KEY?.trim() ?? "";
export const shotstackEnv =
  process.env.SHOTSTACK_ENV?.trim() === "v1" ? "v1" : "stage";
export const videoRenderEnabled = shotstackApiKey.length > 0;

// IndexNow — pings Bing/Yandex the moment new content is published.
export const indexNowKey = process.env.INDEXNOW_KEY?.trim() ?? "";

export function getFunctionUrl(functionName: string) {
  if (!publicSupabaseUrl) {
    return "";
  }

  return `${publicSupabaseUrl}/functions/v1/${functionName}`;
}
