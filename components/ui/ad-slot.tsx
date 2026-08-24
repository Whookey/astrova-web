"use client";

import { useEffect, useRef, useState } from "react";
import { publicAdsenseClientId, publicEnableAds } from "@/lib/config/env";
import { readConsent } from "@/lib/consent";

// A single AdSense unit.
//
// Renders nothing at all unless ads are enabled, a client id is configured and
// the visitor granted cookie consent — the AdSense script itself is only
// injected after consent (see components/ui/analytics-loader.tsx), so pushing
// a slot before that would just error.
//
// Ads are deliberately kept off the signed-in product surface and limited to
// the public content pages, where the traffic actually is.

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

type Props = {
  slot: string;
  format?: "auto" | "fluid";
  layout?: string;
  className?: string;
  label?: string;
};

export function AdSlot({
  slot,
  format = "auto",
  layout,
  className,
  label = "Reklam",
}: Readonly<Props>) {
  const insRef = useRef<HTMLModElement | null>(null);
  const pushedRef = useRef(false);
  const [consented, setConsented] = useState(false);

  useEffect(() => {
    function sync() {
      setConsented(readConsent() === "granted");
    }
    sync();
    window.addEventListener("astrova_consent", sync);
    return () => window.removeEventListener("astrova_consent", sync);
  }, []);

  useEffect(() => {
    if (!consented || pushedRef.current || !insRef.current) return;
    pushedRef.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle ?? []).push({});
    } catch {
      // AdSense not ready yet; the next mount will retry.
      pushedRef.current = false;
    }
  }, [consented]);

  // An empty slot id means no AdSense unit has been created for this placement
  // yet. Rendering the <ins> anyway reserves a box that can never fill, which
  // looks exactly like ads that are broken — so nothing is rendered instead.
  if (!publicEnableAds || !publicAdsenseClientId || !slot || !consented) return null;

  return (
    <aside className={`ad-slot${className ? ` ${className}` : ""}`} aria-label={label}>
      <span className="ad-slot__label">{label}</span>
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={publicAdsenseClientId}
        data-ad-slot={slot}
        data-ad-format={format}
        data-ad-layout={layout}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
