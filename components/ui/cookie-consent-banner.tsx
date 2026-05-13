"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { readConsent, writeConsent } from "@/lib/consent";

function subscribeToConsent(callback: () => void) {
  window.addEventListener("astrova_consent", callback);
  return () => window.removeEventListener("astrova_consent", callback);
}

export function CookieConsentBanner() {
  // Returns null on the server (banner is hidden during SSR to avoid hydration mismatch).
  // Returns the stored consent value on the client.
  const consent = useSyncExternalStore(
    subscribeToConsent,
    readConsent,
    () => "server" as const,
  );

  if (consent !== null) return null;

  return (
    <div className="consent-banner" role="dialog" aria-label="Çerez tercihi" aria-live="polite">
      <div className="consent-banner__body">
        <p className="consent-banner__text">
          Deneyimini iyileştirmek ve içerik performansını ölçmek için analitik çerezler kullanıyoruz.
          Ayrıntılar için{" "}
          <Link href="/cookie-policy" className="consent-banner__link">
            Çerez Politikamızı
          </Link>{" "}
          incele.
        </p>
        <div className="consent-banner__actions">
          <button className="button" type="button" onClick={() => writeConsent("granted")}>
            Kabul Et
          </button>
          <button className="button--ghost" type="button" onClick={() => writeConsent("denied")}>
            Reddet
          </button>
        </div>
      </div>
    </div>
  );
}
