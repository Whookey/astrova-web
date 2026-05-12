"use client";

import { useEffect, useRef } from "react";
import { publicAdsenseClientId, publicEnableAds } from "@/lib/config/env";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export function AdSlot({
  slotId,
  label = "Reklam",
}: Readonly<{
  slotId: string;
  label?: string;
}>) {
  const pushed = useRef(false);

  useEffect(() => {
    if (!pushed.current) {
      pushed.current = true;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        // adsbygoogle not available yet — script may still be loading
      }
    }
  }, []);

  if (!publicEnableAds || !publicAdsenseClientId) {
    return null;
  }

  return (
    <section className="card ad-slot" aria-label={label}>
      <p className="tiny-copy">{label}</p>
      <ins
        className="adsbygoogle ad-slot__box"
        style={{ display: "block" }}
        data-ad-client={publicAdsenseClientId}
        data-ad-slot={slotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </section>
  );
}
