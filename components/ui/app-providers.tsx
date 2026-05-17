"use client";

import { CookieConsentBanner } from "@/components/ui/cookie-consent-banner";
import { ToastProvider } from "@/components/ui/toast-provider";
import { RouteTransitionFeedback } from "@/components/layout/route-transition-feedback";
import { SearchOverlay } from "@/components/search/search-overlay";

export function AppProviders({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ToastProvider>
      <RouteTransitionFeedback />
      {children}
      <SearchOverlay />
      <CookieConsentBanner />
    </ToastProvider>
  );
}
