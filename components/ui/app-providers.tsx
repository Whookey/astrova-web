"use client";

import { CookieConsentBanner } from "@/components/ui/cookie-consent-banner";
import { ToastProvider } from "@/components/ui/toast-provider";

export function AppProviders({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <ToastProvider>
      {children}
      <CookieConsentBanner />
    </ToastProvider>
  );
}
