"use client";

import { useEffect } from "react";
import { readConsent, type ConsentChoice } from "@/lib/consent";

type Props = {
  gaId: string;
  clarityId: string;
  sentryDsn: string;
  adsenseId: string;
  enableAds: boolean;
};

function injectGa(gaId: string) {
  if (!gaId || document.getElementById("ga4-script")) return;
  const s = document.createElement("script");
  s.id = "ga4-script";
  s.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;
  s.async = true;
  document.head.appendChild(s);
  const i = document.createElement("script");
  i.id = "ga4-init";
  i.text = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');`;
  document.head.appendChild(i);
}

function injectClarity(clarityId: string) {
  if (!clarityId || document.getElementById("clarity-script")) return;
  const s = document.createElement("script");
  s.id = "clarity-script";
  s.text = `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${clarityId}");`;
  document.head.appendChild(s);
}

// AdSense sets its own cookies and profiles the visitor, so it is consent-gated
// exactly like GA and Clarity. It used to be rendered straight into <head> from
// the root layout, which loaded it before the visitor answered the banner.
function injectAdsense(adsenseId: string) {
  if (!adsenseId || document.getElementById("adsbygoogle-init")) return;
  const s = document.createElement("script");
  s.id = "adsbygoogle-init";
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adsenseId)}`;
  s.async = true;
  s.crossOrigin = "anonymous";
  document.head.appendChild(s);
}

function applyConsent(consent: ConsentChoice, props: Props) {
  if (consent !== "granted") return;
  if (props.gaId) injectGa(props.gaId);
  if (props.clarityId) injectClarity(props.clarityId);
  if (props.enableAds && props.adsenseId) injectAdsense(props.adsenseId);
}

export function AnalyticsLoader({ gaId, clarityId, sentryDsn, adsenseId, enableAds }: Readonly<Props>) {
  useEffect(() => {
    // Expose Sentry DSN (not PII) immediately — not consent-gated.
    if (sentryDsn) {
      const win = window as unknown as Record<string, unknown>;
      if (!win.__ASTROVA_SENTRY_DSN__) {
        win.__ASTROVA_SENTRY_DSN__ = sentryDsn;
      }
    }

    const propsSnapshot = { gaId, clarityId, sentryDsn, adsenseId, enableAds };
    const current = readConsent();
    if (current) applyConsent(current, propsSnapshot);

    function handleConsentChange(event: Event) {
      const choice = (event as CustomEvent<ConsentChoice>).detail;
      applyConsent(choice, propsSnapshot);
    }

    window.addEventListener("astrova_consent", handleConsentChange);
    return () => window.removeEventListener("astrova_consent", handleConsentChange);
  // Props are stable primitives passed from server layout — exhaustive-deps not needed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
